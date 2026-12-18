import { forwardRef } from "react";

// Code 128 bar/space widths (indices 0..106)
const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
];

const EAN_L = [
  "0001101", "0011001", "0010011", "0111101", "0100011",
  "0110001", "0101111", "0111011", "0110111", "0001011",
];
const EAN_G = [
  "0100111", "0110011", "0011011", "0100001", "0011101",
  "0111001", "0000101", "0010001", "0001001", "0010111",
];
const EAN_R = EAN_L.map((p) =>
  p.replace(/[01]/g, (b) => (b === "1" ? "0" : "1")),
);
const EAN_PARITY = [
  "LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG",
  "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL",
];

export function ean13CheckDigit(digits12: string): string {
  const sum = [...digits12].reduce(
    (acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1),
    0,
  );
  return String((10 - (sum % 10)) % 10);
}

export function isValidEan13(code: string): boolean {
  return (
    /^[0-9]{13}$/.test(code) &&
    ean13CheckDigit(code.slice(0, 12)) === code[12]
  );
}

export function generateEan13(seed?: string): string {
  const clean = (seed || "").replace(/\D/g, "");
  const body =
    clean.length >= 9
      ? clean.slice(0, 9)
      : clean.padStart(6, "0") +
        String(Math.floor(100 + Math.random() * 900));
  const digits12 = ("890" + body).slice(0, 12);
  return digits12 + ean13CheckDigit(digits12);
}

function patternToBits(pattern: string): string {
  let bits = "";
  for (let i = 0; i < pattern.length; i++) {
    bits += (i % 2 === 0 ? "1" : "0").repeat(Number(pattern[i]));
  }
  return bits;
}

export function encodeCode128B(text: string): string {
  const safe = text.replace(/[^\x20-\x7e]/g, "");
  if (!safe) return "";
  const values = [104]; // Start B
  let checksum = 104;
  for (let i = 0; i < safe.length; i++) {
    const val = safe.charCodeAt(i) - 32;
    values.push(val);
    checksum += (i + 1) * val;
  }
  values.push(checksum % 103);
  values.push(106); // Stop
  return values.map((v) => patternToBits(CODE128_PATTERNS[v])).join("");
}

export function encodeEan13(code: string): string {
  const normalized =
    /^[0-9]{12}$/.test(code) ? code + ean13CheckDigit(code) : code;
  if (!isValidEan13(normalized)) return "";
  const parity = EAN_PARITY[Number(normalized[0])];
  let bits = "101";
  for (let i = 1; i <= 6; i++) {
    const d = Number(normalized[i]);
    bits += parity[i - 1] === "L" ? EAN_L[d] : EAN_G[d];
  }
  bits += "01010";
  for (let i = 7; i <= 12; i++) {
    bits += EAN_R[Number(normalized[i])];
  }
  bits += "101";
  return bits;
}

export type BarcodeFormat = "auto" | "CODE128" | "EAN13";

export const BarcodeSvg = forwardRef<
  SVGSVGElement,
  {
    code: string;
    format?: BarcodeFormat;
    height?: number;
    showText?: boolean;
    className?: string;
  }
>(function BarcodeSvg(
  { code, format = "auto", height = 54, showText = true, className },
  ref,
) {
  const trimmed = code.trim();
  const useEan =
    format === "EAN13" ||
    (format === "auto" &&
      (/^[0-9]{12}$/.test(trimmed) || isValidEan13(trimmed)));
  const displayCode =
    useEan && /^[0-9]{12}$/.test(trimmed)
      ? trimmed + ean13CheckDigit(trimmed)
      : trimmed;
  const bits = useEan ? encodeEan13(displayCode) : encodeCode128B(trimmed);

  if (!bits) {
    return (
      <div className="barcode-error">
        {useEan
          ? "Enter 12 or 13 valid digits for EAN-13"
          : "Enter ASCII characters for Code 128"}
      </div>
    );
  }

  const quiet = 10;
  const moduleWidth = 2;
  const width = (bits.length + quiet * 2) * moduleWidth;
  const textHeight = showText ? 18 : 0;
  const totalHeight = height + textHeight + 8;

  // Group contiguous '1' modules into single <rect> elements for crisp rendering
  const rects: { x: number; w: number }[] = [];
  let runStart = -1;
  for (let i = 0; i <= bits.length; i++) {
    if (bits[i] === "1" && runStart === -1) runStart = i;
    else if (bits[i] !== "1" && runStart !== -1) {
      rects.push({
        x: (quiet + runStart) * moduleWidth,
        w: (i - runStart) * moduleWidth,
      });
      runStart = -1;
    }
  }

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${totalHeight}`}
      width={width}
      height={totalHeight}
      className={className}
      role="img"
      aria-label={`Barcode ${displayCode}`}
      style={{
        background: "#ffffff",
        color: "#000000",
        maxWidth: "100%",
        height: "auto",
        borderRadius: 6,
        display: "block",
      }}
    >
      <rect x={0} y={0} width={width} height={totalHeight} fill="#ffffff" />
      {rects.map((r, i) => (
        <rect
          key={i}
          x={r.x}
          y={4}
          width={r.w}
          height={height}
          fill="#000000"
        />
      ))}
      {showText && (
        <text
          x={width / 2}
          y={height + 19}
          textAnchor="middle"
          fontSize="13"
          fontFamily="Consolas, 'Courier New', monospace"
          fontWeight="600"
          fill="#000000"
          letterSpacing="1.5"
        >
          {displayCode}
        </text>
      )}
    </svg>
  );
});
