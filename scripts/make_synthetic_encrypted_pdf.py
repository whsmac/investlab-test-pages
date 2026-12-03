from reportlab.pdfgen import canvas
from reportlab.lib.pdfencrypt import StandardEncryption
import sys
c=canvas.Canvas(sys.argv[1], encrypt=StandardEncryption('fixture-only-123',ownerPassword='synthetic-owner',strength=128))
c.drawString(60,700,'SYNTHETIC TEST DOCUMENT')
c.showPage()
c.drawString(60,700,'SECOND TEST PAGE')
c.save()
