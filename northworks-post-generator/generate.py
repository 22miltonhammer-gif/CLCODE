"""Northworks Facebook Post Generator.

python generate.py         make the next unused post
python generate.py --all   make all posts at once
"""
import argparse
import json
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
CONTENT_FILE = ROOT / "content.json"
USED_FILE = ROOT / "used.json"
OUTPUT_DIR = ROOT / "output"

W, H = 1080, 1350
SS = 2  # draw at double size, then shrink, for smooth edges
MARGIN = 96

# Colours from northworks.netlify.app
CREAM = "#F3F0E8"
PAPER = "#FBFAF6"
GREEN = "#2E4D3D"
GREEN_SOFT = "#3F5B4B"
SAGE = "#A3B29C"
INK = "#1C2A22"
BODY = "#45504A"
LINE = "#C9C4B7"
ON_GREEN = "#F6F3EC"
ON_GREEN_SOFT = "#D5DCD2"

SERIF = "LibreBaskerville-Regular.ttf"
SERIF_BOLD = "LibreBaskerville-Bold.ttf"
SANS = "Inter-Regular.ttf"
SANS_BOLD = "Inter-SemiBold.ttf"


# ---------- drawing helpers (all coordinates in final 1080x1350 pixels) ----------

class Slide:
    def __init__(self, background):
        self.image = Image.new("RGB", (W * SS, H * SS), background)
        self.draw = ImageDraw.Draw(self.image)

    @staticmethod
    def font(name, size):
        return ImageFont.truetype(str(ROOT / "fonts" / name), round(size * SS))

    def width(self, text, name, size, spacing=0):
        length = self.font(name, size).getlength(text) / SS
        return length + spacing * max(len(text) - 1, 0)

    def text(self, x, y, text, name, size, fill, spacing=0, anchor="ls"):
        """Draw one line; y is the baseline unless the anchor says otherwise."""
        font = self.font(name, size)
        if not spacing:
            self.draw.text((x * SS, y * SS), text, font=font, fill=fill, anchor=anchor)
            return
        for char in text:
            self.draw.text((x * SS, y * SS), char, font=font, fill=fill, anchor=anchor)
            x += font.getlength(char) / SS + spacing

    def rect(self, x0, y0, x1, y1, radius=0, fill=None, outline=None, width=2):
        self.draw.rounded_rectangle(
            [x0 * SS, y0 * SS, x1 * SS, y1 * SS], radius * SS,
            fill=fill, outline=outline, width=width * SS if outline else 0)

    def wrap(self, text, name, size, max_width):
        """Wrap into as few lines as possible, with the lines as even as possible."""
        words = text.split()
        best = {len(words): (0, 0, [])}  # first word -> (line count, unevenness, lines)
        for start in range(len(words) - 1, -1, -1):
            options = []
            for end in range(start + 1, len(words) + 1):
                line = " ".join(words[start:end])
                width = self.width(line, name, size)
                if width > max_width and end > start + 1:
                    break
                count, unevenness, rest = best[end]
                options.append((count + 1, unevenness + (max_width - width) ** 2, [line] + rest))
            best[start] = min(options)
        return best[0][2]

    def fit(self, text, name, max_width, max_height, biggest, smallest, leading):
        """Largest size at which the text fits the box."""
        for size in range(biggest, smallest - 1, -2):
            lines = self.wrap(text, name, size, max_width)
            fits_wide = all(self.width(l, name, size) <= max_width for l in lines)
            if fits_wide and len(lines) * size * leading <= max_height:
                return lines, size
        raise ValueError(f"Text is too long for the slide: {text!r}")

    def block(self, x, top, lines, name, size, leading, fill):
        """Draw lines from the given top edge and return the bottom edge."""
        for i, line in enumerate(lines):
            self.text(x, top + size * 0.95 + i * size * leading, line, name, size, fill)
        return top + len(lines) * size * leading

    def brand(self, y, dark=False):
        """The round N mark and spaced wordmark from the website header."""
        r, cx = 34, MARGIN + 34
        self.draw.ellipse([(cx - r) * SS, (y - r) * SS, (cx + r) * SS, (y + r) * SS],
                          fill="#F6F2EA", outline="#DCD6C8", width=SS)
        n_shape = [(566, 530), (728, 530), (1211, 1155), (1211, 530), (1362, 530),
                   (1362, 1408), (1187, 1408), (718, 802), (718, 1408), (566, 1408)]
        scale = r / 726
        self.draw.polygon([((cx + (px - 965) * scale) * SS, (y + (py - 965) * scale) * SS)
                           for px, py in n_shape], fill="#233D30")
        self.text(MARGIN + 88, y + 12, "NORTHWORKS", SERIF, 34,
                  ON_GREEN if dark else INK, spacing=4)

    def save(self, path):
        small = self.image.resize((W, H), Image.LANCZOS)
        # The design has few colours, so a 256-colour PNG looks the same and is far smaller
        small.quantize(256, dither=Image.Dither.NONE).save(path)


# ---------- the three kinds of slide ----------

def hook_slide(post, products):
    """Slide 1. Bundle posts are green, kit posts are cream."""
    dark = post["promotes"] == "complete-bundle"
    s = Slide(GREEN if dark else CREAM)
    if dark:
        s.rect(-60, -60, 420, 210, 44, fill=GREEN_SOFT)
        s.rect(820, 1130, W + 60, H + 60, 44, outline=GREEN_SOFT, width=3)
    else:
        s.rect(-60, -60, 420, 210, 44, fill=GREEN_SOFT)
        s.rect(820, 1130, W + 60, H + 60, 44, outline=LINE, width=3)
    s.draw.ellipse([930 * SS, 130 * SS, 958 * SS, 158 * SS], fill=SAGE)

    lines, size = s.fit(post["hook"], SERIF, W - 2 * MARGIN, 640, 116, 76, 1.22)
    height = len(lines) * size * 1.22
    top = 660 - height / 2
    s.block(MARGIN, top, lines, SERIF, size, 1.22, ON_GREEN if dark else INK)
    s.text(MARGIN, top + height + 84, f"{len(post['tips'])} tips for freelancers",
           SANS_BOLD, 44, ON_GREEN_SOFT if dark else GREEN)
    s.brand(1232, dark)
    return s


def tip_slide(post, index):
    tip, total = post["tips"][index], len(post["tips"])
    s = Slide(CREAM)
    s.rect(56, 56, W - 56, 1120, 32, fill=PAPER, outline="#DEDACF", width=2)

    # Number in a green tab, echoing the block in the website's header area
    s.rect(MARGIN + 12, 56, MARGIN + 172, 236, 0, fill=GREEN)
    s.rect(MARGIN + 12, 200, MARGIN + 172, 260, 28, fill=GREEN)
    s.text(MARGIN + 92, 158, str(index + 1), SERIF, 104, ON_GREEN, anchor="mm")

    x, max_width = MARGIN + 12, W - 2 * (MARGIN + 12)
    title, title_size = s.fit(tip["title"], SERIF, max_width, 330, 88, 64, 1.2)
    text, text_size = s.fit(tip["text"], SANS, max_width, 400, 60, 50, 1.4)
    height = len(title) * title_size * 1.2 + 40 + len(text) * text_size * 1.4
    top = 260 + (1120 - 260 - height) / 2 - 20
    bottom = s.block(x, top, title, SERIF, title_size, 1.2, INK)
    s.block(x, bottom + 40, text, SANS, text_size, 1.4, BODY)

    s.brand(1232)
    s.text(W - MARGIN, 1246, f"Tip {index + 1} of {total}", SANS_BOLD, 38, GREEN, anchor="rs")
    return s


def cta_slide(post, products, website):
    product = products[post["promotes"]]
    s = Slide(GREEN)
    max_width = W - 2 * MARGIN
    title, size = s.fit(post["cta"]["title"], SERIF, max_width, 190, 76, 56, 1.2)
    bottom = s.block(MARGIN, 84, title, SERIF, size, 1.2, ON_GREEN)
    text, text_size = s.fit(post["cta"]["text"], SANS, max_width, 115, 42, 38, 1.35)
    s.block(MARGIN, bottom + 22, text, SANS, text_size, 1.35, ON_GREEN_SOFT)

    # Product card
    top, base = 456, 1044
    s.rect(MARGIN + 22, top + 26, W - MARGIN + 22, base + 22, 24, fill=GREEN_SOFT)
    s.rect(MARGIN, top, W - MARGIN, base, 24, fill=PAPER)
    x, right = MARGIN + 48, W - MARGIN - 48
    s.text(x, top + 88, product["name"], SERIF, 54, INK)
    s.text(x, top + 142, product["tagline"], SANS, 36, BODY)
    s.rect(x, top + 176, right, top + 178, fill=LINE)
    y = top + 234
    for item in product["includes"]:
        s.draw.line([(x * SS, (y - 13) * SS), ((x + 10) * SS, (y - 3) * SS),
                     ((x + 28) * SS, (y - 25) * SS)], fill=GREEN, width=5 * SS, joint="curve")
        s.text(x + 50, y, item, SANS, 38, INK)
        y += 54
    price_y = base - 44
    s.text(x, price_y, product["price"], SANS_BOLD, 56, GREEN)
    if "compare_at" in product:
        after = x + s.width(product["price"], SANS_BOLD, 56) + 28
        s.text(after, price_y, f"instead of {product['compare_at']}", SANS, 36, BODY)

    # Website button
    s.rect(MARGIN, 1100, W - MARGIN, 1212, 20, fill=ON_GREEN)
    s.text(W / 2, 1156, website, SANS_BOLD, 50, GREEN, anchor="mm")
    s.text(W / 2, 1272, "One-off purchase. Instant download.", SANS, 36, ON_GREEN_SOFT, anchor="ms")
    return s


# ---------- posts and bookkeeping ----------

def make_post(post, content):
    folder = OUTPUT_DIR / f"{post['number']:02d}-{post['kit']}"
    slides = [hook_slide(post, content["products"])]
    slides += [tip_slide(post, i) for i in range(len(post["tips"]))]
    slides.append(cta_slide(post, content["products"], content["website"]))

    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("slide-*.png"):
        old.unlink()
    for i, slide in enumerate(slides, 1):
        slide.save(folder / f"slide-{i}.png")
    caption = "\n\n".join([post["caption"], "👉 " + content["products"][post["promotes"]]["url"],
                           " ".join(post["hashtags"])])
    (folder / "caption.txt").write_text(caption + "\n", encoding="utf-8")
    print(f"Made {folder.relative_to(ROOT)} ({len(slides)} slides)")


def load_used():
    return set(json.loads(USED_FILE.read_text())) if USED_FILE.exists() else set()


def save_used(used):
    temporary = USED_FILE.with_suffix(".tmp")
    temporary.write_text(json.dumps(sorted(used)))
    os.replace(temporary, USED_FILE)


def main():
    parser = argparse.ArgumentParser(description="Make Northworks Facebook posts.")
    parser.add_argument("--all", action="store_true", help="make every post at once")
    args = parser.parse_args()

    content = json.loads(CONTENT_FILE.read_text(encoding="utf-8"))
    used = load_used()
    if args.all:
        todo = content["posts"]
    else:
        todo = [p for p in content["posts"] if p["number"] not in used][:1]
    if not todo:
        print("All posts have been used. They are in the output folder.")
        return
    for post in todo:
        make_post(post, content)
        used.add(post["number"])  # only marked once the files exist
        save_used(used)


if __name__ == "__main__":
    main()
