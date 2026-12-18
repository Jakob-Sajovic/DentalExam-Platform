"""
The Word copy of the guide, made from the web guide, so both always say the same.

    python3 tools/guide-to-word.py navodila-samostojna-aplikacija.html "Navodila za uporabo — samostojna aplikacija.docx"

Needs pandoc and python-docx. Afterwards open the file in Word once and update
the table of contents (right click, Update Field), then save.
"""
import re,subprocess,pathlib,sys
from docx import Document
from docx.shared import Pt,RGBColor,Cm,Emu
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
src,out=pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2])
h=src.read_text(encoding="utf8"); h=re.sub(r"<style>.*?</style>","",h,flags=re.S); h=re.sub(r'<nav class="toc".*?</nav>','',h,flags=re.S); h=re.sub(r'<a class="top".*?</a>','',h); h=re.sub(r'<header class="hero">.*?</header>','',h,flags=re.S)
h=re.sub(r'<span class="chip">(.*?)</span>',r"\1:",h); h=re.sub(r'<span class="bdg[^"]*">(.*?)</span>',r"<strong>»\1«</strong>",h)
h=re.sub(r"<summary>(.*?)</summary>",r"<p><strong>\1</strong></p>",h,flags=re.S); h=h.replace("<footer>","<h2>Povezave in pomoč</h2>").replace("<p><strong>Povezave</strong><br>","<p>").replace("</footer>","")
h=re.sub(r'<div class="(warn|note|tip|urlbox|ok)"[^>]*>(.*?)</div>',lambda m:f'<div custom-style="{"Opozorilo" if m.group(1)=="warn" else "Opomba"}">{m.group(2)}</div>',h,flags=re.S)
h=re.sub(r'<p class="cols">(.*?)</p>',r'<div custom-style="Stolpci"><p>\1</p></div>',h,flags=re.S)
h=re.sub(r'<figcaption>(.*?)</figcaption>',r'<div custom-style="Napis"><p>\1</p></div>',h,flags=re.S).replace("<figure>","").replace("</figure>","")
h=re.sub(r'<ul class="checklist">(.*?)</ul>',lambda m:re.sub(r"<li>(.*?)</li>",r"<p>☐ \1</p>",m.group(1),flags=re.S),h,flags=re.S)
h=re.sub(r"<h([234])",lambda m:f"<h{int(m.group(1))-1}",h); h=re.sub(r"</h([234])>",lambda m:f"</h{int(m.group(1))-1}>",h); h=re.sub(r"<title>.*?</title>","",h)
tmp=out.with_suffix(".tmp.html"); tmp.write_text(h,encoding="utf8")
subprocess.run(["pandoc",str(tmp),"-f","html+native_divs","-t","docx","--toc","--toc-depth=2","-M","title=Navodila za uporabo","-M","subtitle=Dentalni pregled, platforma s 3D skeni: samostojna aplikacija","-M","toc-title=Kazalo","-M","lang=sl-SI","-o",str(out)],check=True); tmp.unlink()
d=Document(out); st=d.styles; teal=RGBColor(0,0x79,0x6b); dark=RGBColor(0x1f,0x3b,0x57)
for s in d.sections: s.page_width,s.page_height=Cm(21),Cm(29.7); s.left_margin=s.right_margin=Cm(2.2); s.top_margin=s.bottom_margin=Cm(2)
def font(s,size=None,color=None,bold=None):
    f=s.font; f.name="Segoe UI"; r=s.element.get_or_add_rPr().get_or_add_rFonts()
    for a in ("w:ascii","w:hAnsi","w:cs","w:eastAsia"): r.set(qn(a),"Segoe UI")
    for a in ("w:asciiTheme","w:hAnsiTheme","w:cstheme","w:eastAsiaTheme"):
        if r.get(qn(a)): del r.attrib[qn(a)]
    if size: f.size=Pt(size)
    if color is not None: f.color.rgb=color
    if bold is not None: f.bold=bold
for s in st:
    if s.type==1: font(s)
for n,sz,c in [("Normal",10.5,None),("Body Text",10.5,None),("First Paragraph",10.5,None),("Compact",10.5,None),("Title",26,teal),("Subtitle",13,dark),("Heading 1",17,teal),("Heading 2",13.5,dark),("Heading 3",11.5,dark),("Opozorilo",10.5,None),("Opomba",10.5,None),("Stolpci",8.5,RGBColor(0x60,0x5e,0x5c)),("Napis",9,RGBColor(0x60,0x5e,0x5c))]:
    try: font(st[n],sz,c,True if n.startswith("Heading") or n=="Title" else None)
    except KeyError: print("no style",n)
def box(style,fill,edge):
    p=st[style].element.get_or_add_pPr()
    for tag in ("w:pBdr","w:shd"):
        for x in p.findall(qn(tag)): p.remove(x)
    b=OxmlElement("w:pBdr"); l=OxmlElement("w:left")
    for k,v in (("val","single"),("sz","24"),("space","8"),("color",edge)): l.set(qn("w:"+k),v)
    b.append(l); p.insert_element_before(b,"w:shd","w:tabs","w:suppressAutoHyphens","w:spacing","w:ind","w:jc","w:rPr")
    if fill:
        s=OxmlElement("w:shd"); s.set(qn("w:val"),"clear"); s.set(qn("w:color"),"auto"); s.set(qn("w:fill"),fill); p.insert_element_before(s,"w:tabs","w:suppressAutoHyphens","w:spacing","w:ind","w:jc","w:rPr")
box("Opozorilo","FDF3F4","A4262C"); box("Opomba","F1F8F7","00796B"); box("Stolpci",None,"E1DFDD")
for n in ("Opozorilo","Opomba","Stolpci"): st[n].paragraph_format.left_indent=Cm(.4); st[n].paragraph_format.space_after=Pt(8); st[n].paragraph_format.space_before=Pt(4)
st["Heading 1"].paragraph_format.space_before=Pt(22); st["Heading 2"].paragraph_format.space_before=Pt(14)
for t in d.tables:
    t.autofit=True; pr=t._tbl.tblPr; b=OxmlElement("w:tblBorders")
    for e in ("top","left","bottom","right","insideH","insideV"):
        x=OxmlElement("w:"+e)
        for k,v in (("val","single"),("sz","4"),("space","0"),("color","D0CFCD")): x.set(qn("w:"+k),v)
        b.append(x)
    pr.append(b)
    for r in t.rows: r._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
    t.rows[0]._tr.get_or_add_trPr().append(OxmlElement("w:tblHeader"))
    for r in t.rows[:-1]:
        for c in r.cells:
            for p in c.paragraphs: p.paragraph_format.keep_with_next=True
    for c in t.rows[0].cells:
        s=OxmlElement("w:shd"); s.set(qn("w:val"),"clear"); s.set(qn("w:color"),"auto"); s.set(qn("w:fill"),"E6F2F0"); c._tc.get_or_add_tcPr().append(s)
for s in d.inline_shapes: # screenshots: 11.5 cm wide at most, 12 cm high
    r=s.height/s.width; w=min(Cm(11.5),int(Cm(12)/r)); s.width,s.height=Emu(w),Emu(int(w*r))
for p in d.paragraphs:
    if p._p.findall(".//"+qn("w:drawing")): p.paragraph_format.keep_with_next=True
d.core_properties.author="COMFORTage"; d.core_properties.title="Navodila za uporabo"; d.save(out); print(len(d.paragraphs),"paragraphs",len(d.inline_shapes),"pictures",len(d.tables),"tables")
