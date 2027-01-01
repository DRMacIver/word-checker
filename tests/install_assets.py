"""Optional release tool for the install QR code and launcher icons.

Uses qrcode 8.2, cairosvg 2.8.2, Pillow and zxing-cpp 2.3.0. None are client
dependencies. Run from a checkout if the icon or the Pages address changes.
"""
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree as ET

import cairosvg
import qrcode
from PIL import Image
import zxingcpp

ASSETS = Path(__file__).resolve().parents[1]/'assets'
URL = 'https://drmaciver.github.io/word-checker/'

def launcher(filename,size,scale):
    # The OS supplies the mask. Keep a solid background all the way to the
    # edges and the tiles in the centre of Android's guaranteed safe circle.
    root = ET.parse(ASSETS/'icon.svg').getroot()
    group = ET.Element('g',transform='translate(64 64) scale(%s) translate(-64 -64)'%scale)
    for element in list(root)[1:]:
        root.remove(element)
        group.append(element)
    del root[0].attrib['rx']
    root.append(group)
    png = cairosvg.svg2png(bytestring=ET.tostring(root),output_width=size,output_height=size)
    with Image.open(BytesIO(png)) as icon:
        assert icon.convert('RGBA').getextrema()[3]==(255,255)
        icon.convert('RGB').save(ASSETS/filename,optimize=True)

def qr():
    code = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_Q,box_size=8,border=4)
    code.add_data(URL)
    picture = code.make_image(fill_color='black',back_color='white').get_image().convert('RGB')
    picture.save(ASSETS/'phone.png',optimize=True)
    for width in (130,164,picture.width,492):
        found = zxingcpp.read_barcode(picture.resize((width,width)))
        assert found and found.text == URL
    print('Verified QR at four display sizes',picture.size)

if __name__=='__main__':
    qr()
    launcher('apple-touch-icon.png',180,0.94)
    launcher('maskable-512.png',512,0.78)
