# Recombine Open Peeps parts (CC0, Pablo Stanley) into one peep per trial character.
import copy, sys, xml.etree.ElementTree as ET
NS='http://www.w3.org/2000/svg'; ET.register_namespace('', NS)
src, out = sys.argv[1], sys.argv[2]
def load(k): return ET.parse(f'{src}/peep-{k}.svg').getroot()
P={k:load(k) for k in ['designer','recruiter','seller','student','thinker']}
def parts(k):
    top=P[k][0]; body, head = top[0], top[1]
    return dict(body=body, hair=head[0], face=head[1], beard=head[2], acc=head[3])
# (hair, face, glasses-from or None, body)
CAST={
 'katrin':('seller','recruiter','recruiter','recruiter'),
 'jonas': ('recruiter','student',None,'thinker'),
 'aylin': ('designer','designer','designer','seller'),
 'tom':   ('recruiter','seller','recruiter','designer'),
 'you':   ('student','student',None,'student'),
 'yusuf': ('thinker','thinker',None,'thinker'),
 'lena':  ('seller','seller',None,'student'),
 'mia':   ('designer','student',None,'designer'),
 'jonah': ('student','recruiter','recruiter','seller'),
 'noah':  ('thinker','seller',None,'student'),
}
for who,(h,f,g,b) in CAST.items():
    svg=ET.Element(f'{{{NS}}}svg', viewBox='0 0 850 1200')
    root=ET.SubElement(svg, f'{{{NS}}}g')
    root.append(copy.deepcopy(parts(b)['body']))
    head=ET.SubElement(root, f'{{{NS}}}g', transform='translate(225 0)')
    head.append(copy.deepcopy(parts(h)['hair']))
    head.append(copy.deepcopy(parts(f)['face']))
    head.append(copy.deepcopy(parts(h)['beard']))
    head.append(copy.deepcopy(parts(g)['acc']) if g else ET.Element(f'{{{NS}}}g', transform='translate(47 241)'))
    ET.ElementTree(svg).write(f'{out}/{who}.svg', encoding='unicode')
print('wrote', len(CAST))
