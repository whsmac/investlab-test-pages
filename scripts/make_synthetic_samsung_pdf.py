from reportlab.pdfgen import canvas
from io import BytesIO
from pypdf import PdfReader, PdfWriter
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
import sys
# Entirely synthetic Korean text table; no user document or real account.
pdfmetrics.registerFont(UnicodeCIDFont("HYSMyeongJo-Medium"))
buffer=BytesIO()
c=canvas.Canvas(buffer,pagesize=(1000,700))
X=[30,85,200,265,345,410,500,600,680,755,840,925]
def put(col,y,s):
    c.drawString(X[col],700-y,s)
def two(col,y,a,b):
    put(col,y,a);put(col,y+10,b)
def header():
    c.setFont("HYSMyeongJo-Medium",7)
    for col,a,b in [(0,"거래일자","거래번호"),(1,"거래명","종목명"),(2,"거래수량","거래단가"),(5,"현금잔액","잔고수량"),(8,"통화코드","외화거래금액"),(9,"외화정산금액","외화예수금액")]:
        two(col,100,a,b)
    put(5,119,"펀드평가금액")
def row(y,day,seq,kind,name,qty,price,holding,gross,net,cash):
    two(0,y+2,day,seq)
    put(1,y,kind)
    for i,line in enumerate(name):put(1,y+10*(i+1),line)
    two(2,y,qty,price);two(5,y,"0",holding);two(8,y,"USD",gross);two(9,y,net,cash)
def finish(p):
    c.drawString(450,400,str(p)+"/2");c.showPage()
header()
row(135,"2025/01/03","1","외화입금연계",["USD"],"500","1300","0","500","500","500")
row(175,"2025/01/03","2","미국(NASDAQ)주식매수",["USD ProShares QQQ","3배 ETF"],"2","50","2","100","101","399")
finish(1)
header()
row(135,"2025/01/06","1","미국(NASDAQ)주식매도",["USD ProShares QQQ","3배 ETF"],"1","60","1","60","59","458")
row(175,"2025/01/06","2","배당금입금",["USD"],"5","0","0","5","5","463")
row(215,"2025/01/06","3","세금출금(해외)",["USD"],"1","0","0","1","1","462")
finish(2)
c.save()
buffer.seek(0)
writer=PdfWriter(clone_from=PdfReader(buffer))
writer.encrypt("fixture-only-123",owner_password="synthetic-owner",algorithm="RC4-128")
with open(sys.argv[1],"wb") as output:
    writer.write(output)
