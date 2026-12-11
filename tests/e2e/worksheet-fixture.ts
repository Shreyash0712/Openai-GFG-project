import {
  concatTransformationMatrix, degrees, drawObject, PDFDocument, PDFName, PDFNumber, PDFString,
  popGraphicsState, pushGraphicsState, rgb, StandardFonts,
} from "pdf-lib";

export const worksheetName = "Private worksheet sentinel.pdf";
export const worksheetTitle = "Local source sentinel";
export const rotations = [0, 90, 180, 270];
export const linkSentinel = "https://paperpilot-fixture.invalid/document-action";

// Original synthetic pages. The last page is an image-only worksheet.
export async function worksheetFixture() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.setTitle(worksheetTitle);
  for (const [index, rotation] of rotations.entries()) {
    const page = pdf.addPage([420 + index * 20, 500 - index * 30]);
    page.setCropBox(30, 40, 360 + index * 20, 420 - index * 30);
    page.setRotation(degrees(rotation));
    if (rotation === 270) page.node.set(PDFName.of("UserUnit"), PDFNumber.of(2));
    page.drawText(`Selectable answer landmark ${rotation}`, { x: 60, y: 190, size: 14, font });
    page.drawRectangle({ x: 70, y: 90, width: 100, height: 60, borderColor: rgb(0, 0, 0), borderWidth: 1 });
  }
  const scan = pdf.addPage([240, 140]);
  const pixels = new Uint8Array(240 * 140);
  for (let y = 0; y < 140; y++) {
    for (let x = 0; x < 240; x++) {
      const frame = x >= 22 && x <= 218 && (y === 44 || y === 112) ||
        y >= 44 && y <= 112 && (x === 22 || x === 218);
      const header = x >= 22 && x <= 110 && y >= 23 && y <= 26;
      pixels[y * 240 + x] = frame || header ? 55 : 244 + ((x + 3 * y) % 7);
    }
  }
  const image = pdf.context.register(pdf.context.flateStream(pixels, {
    Type: "XObject", Subtype: "Image", ColorSpace: "DeviceGray", Width: 240, Height: 140,
    BitsPerComponent: 8,
  }));
  const name = scan.node.newXObject("Scan", image);
  scan.pushOperators(pushGraphicsState(), concatTransformationMatrix(240, 0, 0, 140, 0, 0),
    drawObject(name), popGraphicsState());
  pdf.addJavaScript("FixtureAction", `app.launchURL("${linkSentinel}");`);
  pdf.catalog.set(PDFName.of("OpenAction"), pdf.context.obj({
    S: "URI", URI: PDFString.of(linkSentinel),
  }));
  return Buffer.from(await pdf.save());
}
