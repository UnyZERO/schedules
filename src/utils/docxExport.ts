const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = -1;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  }
  return (c ^ -1) >>> 0;
}

function buildStoreZip(
  files: Array<[string, string]>,
  mimeType: string,
): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const [name, content] of files) {
    const nameBytes = encoder.encode(name);
    const dataBytes = encoder.encode(content);
    const crc = crc32(dataBytes);

    const localHeader = new DataView(new ArrayBuffer(30));
    localHeader.setUint32(0, 0x04034b50, true);
    localHeader.setUint16(4, 20, true);
    localHeader.setUint16(6, 0x0800, true);
    localHeader.setUint32(14, crc, true);
    localHeader.setUint32(18, dataBytes.length, true);
    localHeader.setUint32(22, dataBytes.length, true);
    localHeader.setUint16(26, nameBytes.length, true);
    localParts.push(new Uint8Array(localHeader.buffer), nameBytes, dataBytes);

    const centralHeader = new DataView(new ArrayBuffer(46));
    centralHeader.setUint32(0, 0x02014b50, true);
    centralHeader.setUint16(4, 20, true);
    centralHeader.setUint16(6, 20, true);
    centralHeader.setUint16(8, 0x0800, true);
    centralHeader.setUint32(16, crc, true);
    centralHeader.setUint32(20, dataBytes.length, true);
    centralHeader.setUint32(24, dataBytes.length, true);
    centralHeader.setUint16(28, nameBytes.length, true);
    centralHeader.setUint32(42, offset, true);
    centralParts.push(new Uint8Array(centralHeader.buffer), nameBytes);

    offset += 30 + nameBytes.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) {
    centralSize += part.length;
  }

  const endRecord = new DataView(new ArrayBuffer(22));
  endRecord.setUint32(0, 0x06054b50, true);
  endRecord.setUint16(8, files.length, true);
  endRecord.setUint16(10, files.length, true);
  endRecord.setUint32(12, centralSize, true);
  endRecord.setUint32(16, offset, true);

  const blobParts: BlobPart[] = [...localParts, ...centralParts, new Uint8Array(endRecord.buffer)].map(
    (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer,
  );

  return new Blob(blobParts, {type: mimeType});
}

interface FormatFlags {
  b?: boolean;
  i?: boolean;
  u?: boolean;
  s?: boolean;
  z?: number;
}

const escapeXml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const INLINE_TAGS = new Set([
  'B',
  'I',
  'U',
  'S',
  'STRONG',
  'EM',
  'SPAN',
  'A',
  'BR',
  'FONT',
  'STRIKE',
]);

const HEADING_SIZES: Record<string, number> = {H1: 40, H2: 32, H3: 28};

export function buildDocxBlob(title: string, sanitizedHtml: string): Blob {
  const parsed = new DOMParser().parseFromString(
    `<body>${sanitizedHtml}`,
    'text/html',
  ).body;

  const makeRun = (text: string, f: FormatFlags): string =>
    `<w:r><w:rPr><w:rFonts w:ascii="Nirmala UI" w:hAnsi="Nirmala UI" w:cs="Nirmala UI"/>${
      f.b ? '<w:b/>' : ''
    }${f.i ? '<w:i/>' : ''}${f.u ? '<w:u w:val="single"/>' : ''}${
      f.s ? '<w:strike/>' : ''
    }${f.z ? `<w:sz w:val="${f.z}"/>` : ''}</w:rPr><w:t xml:space="preserve">${escapeXml(
      text,
    )}</w:t></w:r>`;

  const collectInline = (node: Node, f: FormatFlags, out: string[]) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        out.push(makeRun(child.textContent || '', f));
      } else if (child.nodeName === 'BR') {
        out.push('<w:r><w:br/></w:r>');
      } else if (child.nodeType === 1) {
        const nextFlags: FormatFlags = {...f};
        const name = child.nodeName;
        if (name === 'B' || name === 'STRONG') nextFlags.b = true;
        if (name === 'I' || name === 'EM') nextFlags.i = true;
        if (name === 'U') nextFlags.u = true;
        if (name === 'S' || name === 'STRIKE' || name === 'DEL') {
          nextFlags.s = true;
        }
        collectInline(child, nextFlags, out);
      }
    });
  };

  const makeParagraph = (
    el: Element,
    f: FormatFlags,
    prefix?: string,
  ): string => {
    const runs: string[] = [];
    if (prefix) runs.push(makeRun(prefix, f));
    collectInline(el, f, runs);
    const jc = (el as HTMLElement).style?.textAlign || '';
    const alignXml = jc
      ? `<w:pPr><w:jc w:val="${jc === 'justify' ? 'both' : jc}"/></w:pPr>`
      : '';
    return `<w:p>${alignXml}${runs.join('')}</w:p>`;
  };

  const paragraphs: string[] = [];

  const walk = (root: Element) => {
    let inlineBuf: Node[] = [];
    const flush = () => {
      if (inlineBuf.length > 0) {
        const wrapper = document.createElement('div');
        inlineBuf.forEach((n) => wrapper.appendChild(n.cloneNode(true)));
        paragraphs.push(makeParagraph(wrapper, {}));
        inlineBuf = [];
      }
    };

    root.childNodes.forEach((child) => {
      const name = child.nodeName;
      if (child.nodeType === 3 || INLINE_TAGS.has(name)) {
        inlineBuf.push(child);
        return;
      }
      flush();
      if (child.nodeType !== 1) return;
      const el = child as Element;
      if (/^H[1-3]$/.test(name)) {
        paragraphs.push(makeParagraph(el, {b: true, z: HEADING_SIZES[name]}));
      } else if (name === 'UL' || name === 'OL') {
        let index = 0;
        el.querySelectorAll(':scope > li').forEach((li) => {
          paragraphs.push(
            makeParagraph(li, {}, name === 'UL' ? '•  ' : `${++index}.  `),
          );
        });
      } else if (
        name === 'DIV' &&
        el.querySelector('div,p,ul,ol,h1,h2,h3') &&
        !(el as HTMLElement).style?.textAlign
      ) {
        walk(el);
      } else {
        paragraphs.push(makeParagraph(el, {}));
      }
    });
    flush();
  };

  walk(parsed);
  if (paragraphs.length === 0) paragraphs.push('<w:p/>');

  const titleEl = document.createElement('div');
  titleEl.textContent = title;

  const docXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    makeParagraph(titleEl, {b: true, z: 44}) +
    paragraphs.join('') +
    '</w:body></w:document>';

  return buildStoreZip(
    [
      [
        '[Content_Types].xml',
        '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      ],
      [
        '_rels/.rels',
        '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      ],
      ['word/document.xml', docXml],
    ],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  );
}
