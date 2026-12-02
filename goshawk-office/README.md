# Goshawk Office — Lightweight Home Office Suite

An ultra-lightweight, Office 365-style Home Office Suite containing only the two everyday apps most home users actually need:

- **Swift Writer** — Familiar Microsoft Word–style Ribbon word processor with native `.docx` (OOXML), `.html`, `.md`, and `.txt` read/write, Print/PDF output, Styles gallery, tables, images, headers/footers, page numbers, margins/orientation/columns, Format Painter, Find & Replace, Navigation Outline, and Review Comments.
- **Gannet Sheets** — Familiar Microsoft Excel–style Ribbon spreadsheet with native `.xlsx` (OOXML), `.csv`, and `.tsv` read/write, 50+ Excel formulas (`SUM`, `SUMIF`, `SUMIFS`, `AVERAGE`, `COUNTIF`, `IF`, `IFS`, `IFERROR`, `VLOOKUP`, `XLOOKUP`, `INDEX`, `MATCH`, `PMT`, `FV`, `PV`, `TODAY`, `DAYS`, cross-sheet refs), Fill Handle autofill, AutoSum, interactive Column/Line/Pie charts, Conditional Formatting, AutoFilter, Sort, Freeze Panes, Merge & Center, and Multi-Sheet tabs.

## Install on Goshawk OS / Arch Linux

```bash
tar -xzf goshawk-office.tar.gz
cd goshawk-office
./install.sh
```

## Launch

- Start Menu -> **Office** -> **Swift Writer** or **Gannet Sheets**
- Terminal: `swift-writer [document.docx]` or `gannet-sheets [budget.xlsx]`
- Double-click any `.docx`, `.xlsx`, `.csv`, or `.tsv` file in Dolphin.
