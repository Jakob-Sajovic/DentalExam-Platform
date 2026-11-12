#!/usr/bin/env python3
"""
Builds src/data/settlements-data.ts: every settlement of Slovenia with its
municipality (občina), statistical region and degree of urbanisation.

The data is a snapshot of ONE YEAR and must be rebuilt when SURS publishes a
new one (each spring, state on 1 January): populations change, settlements
are renamed, merged or moved between municipalities, and the settlement type
shown in the app is computed from that year's population (see
sursTypeOf in src/model/settlements.ts). The year is written into the data
file and shown in the app.

Sources (all free to reuse with the source named):
  SURS, SiStat table 05C5006S "Prebivalstvo - izbrani kazalniki, občine in
    naselja": settlement codes and names, population on 1 January.
    https://pxweb.stat.si/SiStatData/pxweb/sl/Data/-/05C5006S.px
    Terms: https://www.stat.si/StatWeb/StaticPages/Index/Copyright
    ("Vir: SURS"; changes must be marked)
  SURS, SiStat table H232S "Prebivalstvo, mestna naselja": SURS's list of
    urban settlements (mestna naselja), used as the urban / non-urban mark.
    https://pxweb.stat.si/SiStatData/pxweb/sl/Data/-/H232S.px
  Eurostat, "Local Administrative Units (LAU)" correspondence table
    EU-27-LAU-2024-NUTS-2024.xlsx, sheet SI: NUTS 3 region and DEGURBA of each
    municipality.
    https://ec.europa.eu/eurostat/web/nuts/local-administrative-units

Usage:  python3 tools/build-settlements.py [YEAR] [--lau path/to/file.xlsx]
Needs openpyxl. Run it again when SURS publishes a new year or Eurostat a new
LAU table; the output is committed.
"""
import datetime
import io
import json
import os
import sys
import time
import urllib.request

import openpyxl

SURS_API = "https://pxweb.stat.si/SiStatData/api/v1/sl/Data/05C5006S.px"
URBAN_API = "https://pxweb.stat.si/SiStatData/api/v1/sl/Data/H232S.px"
LAU_URL = "https://ec.europa.eu/eurostat/documents/345175/501971/EU-27-LAU-2024-NUTS-2024.xlsx"
LAU_FILE = "EU-27-LAU-2024-NUTS-2024.xlsx"
# NUTS 3 code -> index into STAT_REGIONS (src/model/demographics.ts)
NUTS3 = ["SI031", "SI032", "SI033", "SI034", "SI035", "SI036", "SI037", "SI041", "SI042", "SI038", "SI043", "SI044"]


def fetch(url, data=None):
    headers = {"User-Agent": "Mozilla/5.0"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    for attempt in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=180).read()
        except OSError:  # the SURS server now and then resets a connection
            if attempt == 3:
                raise
            time.sleep(5)


def main():
    args = sys.argv[1:]
    lau_path = None
    if "--lau" in args:
        i = args.index("--lau")
        lau_path = args[i + 1]
        del args[i : i + 2]

    meta = json.loads(fetch(SURS_API))
    years = next(v for v in meta["variables"] if v["code"] == "LETO")["values"]
    year = args[0] if args else years[-1]
    query = {
        "query": [
            {"code": "LETO", "selection": {"filter": "item", "values": [year]}},
            {"code": "MERITVE", "selection": {"filter": "item", "values": ["1"]}},
        ],
        "response": {"format": "json-stat2"},
    }
    table = json.loads(fetch(SURS_API, json.dumps(query).encode()))
    cat = table["dimension"]["OBČINA/NASELJE"]["category"]
    index, label, value = cat["index"], cat["label"], table["value"]

    # SURS's urban settlements in the same year (codes are the settlement codes)
    urban_query = {"query": [{"code": "LETO", "selection": {"filter": "item", "values": [year]}}], "response": {"format": "json-stat2"}}
    urban_table = json.loads(fetch(URBAN_API, json.dumps(urban_query).encode()))
    urban = {k for k in urban_table["dimension"]["MESTNO NASELJE"]["category"]["index"] if k != "TOT"}
    unknown = sorted(k for k in urban if k not in index)
    if unknown or len(urban) < 50:
        sys.exit(f"urban settlement list does not match the settlement table: {unknown or len(urban)}")

    lau_bytes = open(lau_path, "rb").read() if lau_path else fetch(LAU_URL)
    sheet = openpyxl.load_workbook(io.BytesIO(lau_bytes), read_only=True)["SI"]
    rows = [r for r in sheet.iter_rows(values_only=True)]
    head = list(rows[0])
    col = {name: head.index(name) for name in ("NUTS3", "LAU CODE", "LAU NAME NATIONAL", "DEGURBA")}
    lau = {f"{int(r[col['LAU CODE']]):03d}": r for r in rows[1:] if r[col["NUTS3"]]}

    municipalities = sorted(k for k in index if len(k) == 3)
    missing = [m for m in municipalities if m not in lau]
    if missing or len(lau) != len(municipalities):
        sys.exit(f"SURS and Eurostat municipality codes differ: {missing or sorted(set(lau) - set(municipalities))}")

    out, count = [], 0
    for m in municipalities:
        r = lau[m]
        setts = []
        for k in sorted(k for k in index if len(k) == 6 and k.startswith(m)):
            name = label[k].split(" ", 1)[1].strip()
            if "|" in name or ";" in name:
                sys.exit(f"separator in a settlement name: {name}")
            setts.append(f"{k[3:]};{name};{int(value[index[k]] or 0)}" + (";1" if k in urban else ""))
            count += 1
        out.append([m, str(r[col["LAU NAME NATIONAL"]]).strip(), NUTS3.index(r[col["NUTS3"]]), int(r[col["DEGURBA"]]), "|".join(setts)])

    here = os.path.dirname(os.path.abspath(__file__))
    target = os.path.join(here, "..", "src", "data", "settlements-data.ts")
    os.makedirs(os.path.dirname(target), exist_ok=True)
    today = datetime.date.today().isoformat()
    with open(target, "w", encoding="utf-8", newline="\n") as f:
        f.write("// Generated by tools/build-settlements.py — do not edit by hand.\n")
        f.write("// Vir: SURS (naselja, občine, prebivalstvo, mestna naselja); Eurostat (statistična regija NUTS 3, DEGURBA občine).\n")
        f.write("// Preračun: združeno v eno tabelo; brez drugih sprememb.\n")
        f.write(f"// Snapshot of {year}: rebuild when SURS publishes a new year (the settlement type is computed from this population).\n\n")
        f.write("export const SETTLEMENT_DATA_INFO = " + json.dumps({
            "sursTable": "05C5006S", "urbanTable": "H232S", "sursYear": year, "lauFile": LAU_FILE, "built": today,
            "municipalities": len(out), "settlements": count, "urbanSettlements": len(urban),
        }, ensure_ascii=False) + ";\n\n")
        f.write("/** [občina code, name, region index (STAT_REGIONS), DEGURBA 1–3, \"code;name;population[;1 = on SURS's list of urban settlements]|…\"] */\n")
        f.write("export const MUNICIPALITY_ROWS: [string, string, number, number, string][] = [\n")
        for row in out:
            f.write("  " + json.dumps(row, ensure_ascii=False) + ",\n")
        f.write("];\n")
    print(f"{len(out)} municipalities, {count} settlements, year {year} -> {os.path.normpath(target)}")


if __name__ == "__main__":
    main()
