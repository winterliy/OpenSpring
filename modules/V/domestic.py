"""Regenerate the two dated public timetable extracts with Python 3.9+."""
from pathlib import Path
import csv
import io
import json
import re
import urllib.request
import zipfile


def source(code, date, file_id):
    root = "https://www.data.go.kr"
    with urllib.request.urlopen(f"{root}/data/{code}/fileData.do", timeout=15) as r:
        page = r.read().decode("utf-8")
    info = json.loads(re.search('ld\\+json">(.*?)</script>', page).group(1))
    if (info["license"]["name"] != "이용허락범위 제한 없음"
            or not info["alternateName"].endswith("_" + date)):
        raise ValueError("Recheck licence, layout and displayed reference date")
    address = root + "/cmm/cmm/fileDownload.do?atchFileId=FILE_00000000" + file_id + "&fileDetailSn=1"
    with urllib.request.urlopen(address, timeout=15) as r:
        data = r.read(2_000_000)
        if len(data) >= 2_000_000:
            raise ValueError("Unexpected file size")
        return data


def minutes(value):
    if not value.strip():
        return None
    hour, minute = map(int, value.split(":"))
    if not (0 <= hour <= 23 and 0 <= minute < 60):
        raise ValueError(value)
    return hour * 60 + minute + (1440 if hour < 3 else 0)


def build(rail, bus):
    trains = {}
    with zipfile.ZipFile(io.BytesIO(rail)) as archive:
        for file in archive.infolist():
            if file.file_size > 100_000:
                raise ValueError(file.filename)
            key = re.search(r"\((평일|휴일) (상선|하선)\)", file.filename)
            day, direction = key.groups()
            stations = {}
            rows = csv.reader(archive.read(file).decode("cp949").splitlines())
            head = next(rows)
            for name, *cells in rows:
                stations[name.strip()] = [minutes(v) for v in cells]
                if len(cells) != 121:
                    raise ValueError(name)
            if len(stations) != 22:
                raise ValueError(file.filename)
            trains.setdefault(day, []).append(stations)
    rows = csv.reader(io.StringIO(bus.decode("utf-8-sig")))
    if next(rows)[:5] != ["도착지", "출발지", "시간", "구분", "요일"]:
        raise ValueError("Unknown bus format")
    buses = {}
    for dest, origin, time, level, day, _, note in rows:
        buses.setdefault(origin, {}).setdefault(dest, []).append(
            [minutes(time), day, level, note])
    return {"train": trains, "bus": buses}


if __name__ == "__main__":
    snapshot = build(source("15000960", "20250831", "3539215"),
                     source("15041760", "20260918", "7687792"))
    Path(__file__).with_name("domestic.json").write_text(
        json.dumps(snapshot, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf-8")
