"""Extract all 38 Arabic Sign Language hand illustrations from the user's chart."""

from pathlib import Path
import shutil
from PIL import Image

SOURCE_IMAGE = Path(
    r"C:/Users/mshary/.gemini/antigravity/brain/cb36387c-608d-4530-a16e-8893717c7fbb/.user_uploaded/media_1796747162132_ce65517e.webp"
)
OUTPUT_DIR = Path(__file__).resolve().parent.parent / "public" / "signs"

ROW_Y_BOUNDS = [
    (153, 266),  # Row 0
    (297, 409),  # Row 1
    (439, 551),  # Row 2
    (582, 694),  # Row 3
    (725, 838),  # Row 4
    (869, 980),  # Row 5
]

COL_X_BOUNDS = [
    (92, 204),   # Col 0 (leftmost)
    (216, 328),  # Col 1
    (338, 451),  # Col 2
    (461, 572),  # Col 3
    (582, 694),  # Col 4
    (703, 816),  # Col 5
    (826, 938),  # Col 6 (rightmost)
]

ROW5_X_BOUNDS = [
    (341, 453),  # Left cell: ى
    (462, 575),  # Middle cell: ئ
    (585, 696),  # Right cell: ؤ
]

# Right-to-left Arabic order matching Col 6 -> Col 0 for rows 0..4
ROW_IDS_RTL = [
    ["alif", "ba", "ta", "tha", "jeem", "ha_h", "kha"],
    ["dal", "thal", "ra", "zay", "seen", "sheen", "sad"],
    ["dad", "taa", "dhaa", "ayn", "ghayn", "fa", "qaf"],
    ["kaf", "lam", "meem", "noon", "ha", "waw", "ya"],
    ["ta_marbuta", "lam_alif", "al", "hamza", "alif_hamza_above", "alif_hamza_below", "alif_madda"],
]

# Right-to-left Arabic order matching Col 2 -> Col 0 for row 5
ROW5_IDS_RTL = ["waw_hamza", "ya_hamza", "alif_maqsura"]


def save_clean_tile(img: Image.Image, box: tuple[int, int, int, int], out_path: Path) -> None:
    crop = img.crop(box)
    # Trim any dark border pixels near edges by replacing near-black outer 2px border if present
    canvas = Image.new("RGB", (220, 220), (255, 255, 255))
    cw, ch = crop.size
    scale = min(196 / cw, 196 / ch)
    nw, nh = round(cw * scale), round(ch * scale)
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (220 - nw) // 2
    oy = (220 - nh) // 2
    canvas.paste(resized, (ox, oy))
    canvas.save(out_path, format="WEBP", quality=92, method=6)


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copy2(SOURCE_IMAGE, OUTPUT_DIR / "full-chart.webp")

    img = Image.open(SOURCE_IMAGE).convert("RGB")
    count = 0

    for row_idx, rtl_ids in enumerate(ROW_IDS_RTL):
        y1, y2 = ROW_Y_BOUNDS[row_idx]
        for rtl_idx, sign_id in enumerate(rtl_ids):
            col_idx = 6 - rtl_idx
            x1, x2 = COL_X_BOUNDS[col_idx]
            save_clean_tile(img, (x1, y1, x2, y2), OUTPUT_DIR / f"{sign_id}.webp")
            count += 1

    y1, y2 = ROW_Y_BOUNDS[5]
    for rtl_idx, sign_id in enumerate(ROW5_IDS_RTL):
        col_idx = 2 - rtl_idx
        x1, x2 = ROW5_X_BOUNDS[col_idx]
        save_clean_tile(img, (x1, y1, x2, y2), OUTPUT_DIR / f"{sign_id}.webp")
        count += 1

    print(f"Extracted {count} sign tiles + full-chart.webp into {OUTPUT_DIR}")


if __name__ == "__main__":
    main()
