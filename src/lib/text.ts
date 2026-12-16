const RTL_CHARACTERS = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

/** Characters outside jsPDF's built-in WinAnsi fonts are rendered as shaped text images. */
const COMPLEX_PDF_CHARACTERS = /[^\u0020-\u007E\u00A0-\u00FF\u2010-\u2027\u2030-\u204A\u20AC\u2122\u2212]/;

export function isRtlText(value: string) {
  return RTL_CHARACTERS.test(value);
}

export function needsShapedPdfText(value: string) {
  return COMPLEX_PDF_CHARACTERS.test(value);
}
