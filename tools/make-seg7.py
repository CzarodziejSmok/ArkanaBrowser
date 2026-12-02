# Generuje css/seg7.woff (czcionka 7-segmentowa kalkulatora, 'Arkana Seg7'). Wymaga: pip install fonttools. Uruchom z głównego folderu: python tools/make-seg7.py css/seg7.woff
import sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
UPM=1000; ADV=600; H=720; LM=50; W=500; T=92; G=12
xl=LM+T/2; xr=LM+W-T/2; ya=H-T/2; yg=H/2; yd=T/2
def area(p): return sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)))/2
def hbar(yc,xa,xb): return [(xa,yc),(xa+T/2,yc+T/2),(xb-T/2,yc+T/2),(xb,yc),(xb-T/2,yc-T/2),(xa+T/2,yc-T/2)]
def vbar(xc,y0,y1): return [(xc,y0),(xc+T/2,y0+T/2),(xc+T/2,y1-T/2),(xc,y1),(xc-T/2,y1-T/2),(xc-T/2,y0+T/2)]
SEG={'a':hbar(ya,xl+G,xr-G),'g':hbar(yg,xl+G,xr-G),'d':hbar(yd,xl+G,xr-G),
     'b':vbar(xr,yg+G,ya-G),'c':vbar(xr,yd+G,yg-G),'f':vbar(xl,yg+G,ya-G),'e':vbar(xl,yd+G,yg-G)}
DIG={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg'}
OTH={'hyphen':'g','E':'adefg','r':'eg','o':'cdeg'}
def glyph(polys):
    pen=TTGlyphPen(None)
    for p in polys:
        p=[(round(x),round(y)) for x,y in p]
        if area(p)>0: p=p[::-1]   # TrueType: kontury zewnętrzne zgodnie z ruchem wskazówek zegara
        pen.moveTo(p[0]); [pen.lineTo(q) for q in p[1:]]; pen.closePath()
    return pen.glyph()
def rect(x0,y0,x1,y1): return [(x0,y0),(x0,y1),(x1,y1),(x1,y0)]
names={'.notdef':(ADV,[]),'space':(300,[])}
for d,s in DIG.items(): names[{'0':'zero','1':'one','2':'two','3':'three','4':'four','5':'five','6':'six','7':'seven','8':'eight','9':'nine'}[d]]=(ADV,[SEG[c] for c in s])
for n,s in OTH.items(): names[n]=(ADV,[SEG[c] for c in s])
names['period']=(220,[rect(70,0,70+96,96)])
cmap={0x20:'space',0xA0:'space',0x2E:'period',0x2C:'period',0x2D:'hyphen',0x2212:'hyphen',0x2013:'hyphen',0x45:'E',0x65:'E',0x72:'r',0x6F:'o'}
for d,n in zip('0123456789',['zero','one','two','three','four','five','six','seven','eight','nine']): cmap[ord(d)]=n
order=list(names)
fb=FontBuilder(UPM,isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap)
fb.setupGlyf({n:glyph(p) for n,(a,p) in names.items()})
fb.setupHorizontalMetrics({n:(a,0) for n,(a,p) in names.items()})
fb.setupHorizontalHeader(ascent=800,descent=-200)
fb.setupNameTable({'familyName':'Arkana Seg7','styleName':'Regular','uniqueFontIdentifier':'Arkana Seg7 1.0','fullName':'Arkana Seg7 Regular','psName':'ArkanaSeg7-Regular','version':'Version 1.000','copyright':'Arkana Browser'})
fb.setupOS2(sTypoAscender=800,sTypoDescender=-200,sTypoLineGap=0,usWinAscent=900,usWinDescent=250,fsType=0,achVendID='ARKN')
fb.setupPost()
f=fb.font
# bounding boxes / hmtx lsb
from fontTools.ttLib import TTFont
f['hmtx'].metrics={n:(a,f['glyf'][n].xMin if hasattr(f['glyf'][n],'xMin') else 0) for n,(a,p) in names.items()}
f.flavor='woff'; f.save(sys.argv[1] if len(sys.argv)>1 else 'css/seg7.woff')

