#!/usr/bin/env python3
import os
import re
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT

REPORTS = [
    (
        "docs/subjects/01-web-security/report.md",
        "docs/word/01-web-security/CyberGuard_WebAnToan_BaoCao.docx",
        "BÁO CÁO HỌC PHẦN: PHÁT TRIỂN PHẦN MỀM WEB AN TOÀN",
    ),
    (
        "docs/subjects/02-image-processing/report.md",
        "docs/word/02-image-processing/CyberGuard_XuLyAnh_BaoCao.docx",
        "BÁO CÁO HỌC PHẦN: XỬ LÝ ẢNH & THỊ GIÁC MÁY TÍNH",
    ),
    (
        "docs/subjects/03-data-analytics/report.md",
        "docs/word/03-data-analytics/CyberGuard_PhanTichDuLieu_BaoCao.docx",
        "BÁO CÁO HỌC PHẦN: PHÂN TÍCH VÀ TRỰC QUAN HÓA DỮ LIỆU",
    ),
    (
        "docs/subjects/04-scripting-language/report.md",
        "docs/word/04-scripting-language/CyberGuard_NgonNguKichBan_BaoCao.docx",
        "BÁO CÁO HỌC PHẦN: NGÔN NGỮ KỊCH BẢN ỨNG DỤNG",
    ),
]

def markdown_to_docx(md_path, docx_path, main_title):
    print(f"Converting {md_path} -> {docx_path}...")
    doc = Document()
    
    # Set default style font
    style = doc.styles['Normal']
    font = style.font
    font.name = 'Arial'
    font.size = Pt(11)
    font.color.rgb = RGBColor(0x33, 0x33, 0x33)

    # Title
    title_p = doc.add_paragraph()
    title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_run = title_p.add_run(main_title)
    title_run.bold = True
    title_run.font.size = Pt(18)
    title_run.font.color.rgb = RGBColor(0x1a, 0x36, 0x5d) # navy

    sub_p = doc.add_paragraph()
    sub_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub_run = sub_p.add_run("Hệ Thống Quản Lý Cyber Game Toàn Diện — CyberGuard\n")
    sub_run.font.size = Pt(13)
    sub_run.font.italic = True
    sub_run.font.color.rgb = RGBColor(0x4a, 0x55, 0x68)

    with open(md_path, 'r', encoding='utf-8') as f:
        lines = f.readlines()

    in_table = False
    table_lines = []

    def flush_table():
        nonlocal in_table, table_lines
        if not table_lines:
            in_table = False
            return
        
        # Parse table lines
        parsed_rows = []
        for line in table_lines:
            cleaned = line.strip().strip('|')
            if not cleaned or re.match(r'^[\s\:\-\|]+$', cleaned):
                continue
            cells = [c.strip() for c in cleaned.split('|')]
            parsed_rows.append(cells)
        
        if parsed_rows:
            num_cols = max(len(r) for r in parsed_rows)
            t = doc.add_table(rows=len(parsed_rows), cols=num_cols)
            t.alignment = WD_TABLE_ALIGNMENT.CENTER
            t.style = 'Table Grid'
            for r_idx, row_data in enumerate(parsed_rows):
                for c_idx, cell_value in enumerate(row_data):
                    if c_idx < num_cols:
                        cell = t.cell(r_idx, c_idx)
                        cell.text = cell_value
                        if r_idx == 0:
                            for p in cell.paragraphs:
                                for r in p.runs:
                                    r.bold = True
                                    r.font.size = Pt(10)
                                    r.font.color.rgb = RGBColor(0x1a, 0x20, 0x2c)
                        else:
                            for p in cell.paragraphs:
                                for r in p.runs:
                                    r.font.size = Pt(9.5)
            doc.add_paragraph()
        table_lines = []
        in_table = False

    for line in lines:
        stripped = line.strip()
        
        # Table detection
        if stripped.startswith('|') and stripped.endswith('|'):
            in_table = True
            table_lines.append(stripped)
            continue
        elif in_table:
            flush_table()

        if not stripped:
            continue

        # Skip main markdown top header if redundant
        if stripped.startswith('# '):
            continue
        elif stripped.startswith('## '):
            h = doc.add_heading(stripped[3:], level=1)
            for r in h.runs:
                r.font.color.rgb = RGBColor(0x2b, 0x6c, 0xb0)
        elif stripped.startswith('### '):
            h = doc.add_heading(stripped[4:], level=2)
            for r in h.runs:
                r.font.color.rgb = RGBColor(0x2d, 0x37, 0x48)
        elif stripped.startswith('#### '):
            doc.add_heading(stripped[5:], level=3)
        elif stripped.startswith('- ') or stripped.startswith('* '):
            text = stripped[2:]
            doc.add_paragraph(text, style='List Bullet')
        elif re.match(r'^\d+\.\s', stripped):
            text = re.sub(r'^\d+\.\s', '', stripped)
            doc.add_paragraph(text, style='List Number')
        elif stripped.startswith('> '):
            p = doc.add_paragraph()
            r = p.add_run(stripped[2:])
            r.font.italic = True
            r.font.color.rgb = RGBColor(0x71, 0x80, 0x96)
        elif stripped.startswith('```'):
            continue
        else:
            doc.add_paragraph(stripped)

    if in_table:
        flush_table()

    os.makedirs(os.path.dirname(docx_path), exist_ok=True)
    doc.save(docx_path)
    print(f"Successfully saved {docx_path}")

def main():
    for md, docx, title in REPORTS:
        markdown_to_docx(md, docx, title)
    print("All docx documents generated successfully!")

if __name__ == '__main__':
    main()
