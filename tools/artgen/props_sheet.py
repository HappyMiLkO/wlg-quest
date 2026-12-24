from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PROPS = Path(r"C:\Projects\games\WLGQuest\tools\props\out")
names = sorted(p.stem for p in PROPS.glob("*.png"))
FONT = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 16)
cell_w, cell_h = 220, 240
cols = 7
rows = (len(names) + cols - 1) // cols
sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (60, 60, 68))
d = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    im = Image.open(PROPS / f"{n}.png").convert("RGBA")
    w, h = im.size
    k = min((cell_w - 20) / w, (cell_h - 46) / h)
    im2 = im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    cx, cy = (i % cols) * cell_w, (i // cols) * cell_h
    sheet.paste(im2, (cx + (cell_w - im2.width) // 2, cy + 26 + (cell_h - 36 - im2.height) // 2), im2)
    d.text((cx + 6, cy + 4), f"{n} {w}x{h}", fill=(255, 230, 130), font=FONT)
sheet.save(r"T:\wlg_art\review\props_sheet.jpg", "JPEG", quality=88)
print("ok", len(names))
