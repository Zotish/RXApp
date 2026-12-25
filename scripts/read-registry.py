"""Turns the health directorate's facility list (an Excel file) into plain rows for scripts/build-hospitals.mjs.

The file comes from the DGHS Facility Registry, https://hrm.dghs.gov.bd/public/facility-registry/reports/organization-list :
choose these columns, in this order, and export to Excel (the address below does it in one go):

  ID, Name, NameBn, Type, Function, Ownership, Agency, Division, District, Upazila, Union, Private, Lat, Lon, Phone, Mobile

  https://hrm.dghs.gov.bd/public/facility-registry/reports/organization-list?submit=Run&is_active=1&ret=excel
    &columns_csv=id,name,name_bn,facility_type_name,facility_function_name,facility_ownership_name,facility_agency_name,division_name,district_name,upazila_name,union_name,is_private,latitude,longitude,land_phone_1,mobile_1
    &alias_columns_csv=ID,Name,NameBn,Type,Function,Ownership,Agency,Division,District,Upazila,Union,Private,Lat,Lon,Phone,Mobile

usage: python3 -I scripts/read-registry.py registry.xlsx rows.jsonl      (nothing in the file is run; it is only read)
"""
import json, re, sys, zipfile
from xml.etree import ElementTree as ET
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
z = zipfile.ZipFile(sys.argv[1])
strings = []
for _, el in ET.iterparse(z.open('xl/sharedStrings.xml')):
    if el.tag == NS + 'si':
        strings.append(''.join(t.text or '' for t in el.iter(NS + 't'))); el.clear()
col = lambda ref: sum((ord(ch) - 64) * 26 ** i for i, ch in enumerate(reversed(re.match(r'[A-Z]+', ref).group(0)))) - 1
rows = []
for _, el in ET.iterparse(z.open('xl/worksheets/sheet1.xml')):
    if el.tag == NS + 'row':
        cells = {}
        for c in el.iter(NS + 'c'):
            v = c.find(NS + 'v'); t = c.get('t')
            text = '' if v is None or v.text is None else (strings[int(v.text)] if t == 's' else v.text)
            if t == 'inlineStr': text = ''.join(x.text or '' for x in c.iter(NS + 't'))
            cells[col(c.get('r'))] = text.strip()
        rows.append([cells.get(i, '') for i in range(max(cells) + 1)] if cells else [])
        el.clear()
head = rows[0]; print('columns:', head); print('rows:', len(rows) - 1)
with open(sys.argv[2], 'w', encoding='utf8') as out:
    for r in rows[1:]:
        r = r + [''] * (len(head) - len(r))
        out.write(json.dumps(dict(zip(head, r)), ensure_ascii=False) + '\n')
