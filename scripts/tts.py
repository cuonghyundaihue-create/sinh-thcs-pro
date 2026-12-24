# Đọc content/audio.json bằng giọng VAIS1000 (piper, CC BY 4.0) rồi nén mp3 vào public/audio.
import json,os,re,sys,subprocess,hashlib,sherpa_onnx,numpy as np
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');V=os.environ['TTS_MODEL'];O=R+'/public/audio';os.makedirs(O,exist_ok=True)
AB=dict(zip('ABCDĐEGHIKLMNOPQRSTUVXYF',"a|bê|xê|dê|đê|e|giê|hát|i|ca|en-lờ|em-mờ|en-nờ|o|pê|quy|e-rờ|ét-sì|tê|u|vê|ích|i-dài|ép".split('|')))
W={'NST':'nhiễm sắc thể','DNA':'đê en a','mRNA':'em a rờ en a','tRNA':'tê a rờ en a','rRNA':'rờ a rờ en a','RNA':'a rờ en a','HIV':'hát i vê','AIDS':'ết','CO':'xê ô','COVID':'cô vít','CRISPR':'cờ rít pơ','HCl':'a xít clo hi đờ ríc','F1':'ép một','F2':'ép hai','GF1':'giao tử ép một','GP':'giao tử pê','T3':'tê ba','T4':'tê bốn','kcal':'ki lô ca lo','kg':'ki lô gam','ml':'mi li lít','mm':'mi li mét','cm':'xăng ti mét','m²':'mét vuông','acid':'a xít','Acid':'a xít','virus':'vi rút','Virus':'vi rút','lipid':'li pít','Lipid':'li pít','enzyme':'en zim','Enzyme':'en zim','Mendel':'men đen','uracil':'u ra xin','plasmid':'pờ lát mít','Plasmid':'pờ lát mít','chromatid':'crô ma tít','nephron':'nê phơ rông','Nephron':'nê phơ rông','Darwin':'đác uyn','Down':'đao','Turner':'tớc nơ','phosphate':'phốt phát','oxygen':'ô xi','Oxygen':'ô xi','carbon':'các bon','Carbon':'các bon','dioxide':'đi ô xít','glucose':'glu cô','Glucose':'glu cô','protein':'prô tê in','Protein':'prô tê in','vaccine':'vắc xin','Vaccine':'vắc xin','hormone':'hoóc môn','Hormone':'hoóc môn','insulin':'in su lin','amino':'a min','gene':'gen','Gene':'gen','allele':'a len','Allele':'a len','nucleotide':'nu clê ô tít','Nucleotide':'nu clê ô tít','polypeptide':'pô li péc tít','ribosome':'ri bô xôm','Ribosome':'ri bô xôm','carbohydrate':'các bô hi đờ rát','Carbohydrate':'các bô hi đờ rát','calcium':'can xi','vitamin':'vi ta min','Anopheles':'a nô phen','GMO':'giê em ô','ATP':'a tê pê'}
def norm(t,key=''):
    t=t.replace('viết tắt NST','viết tắt là en ét tê');t=re.sub(r'(?<=\d) g\b',' gam',t)
    lai=re.match(r's9-0[128]',key)
    t=t.replace('CO₂','các bon đi ô xít').replace('O₂','ô xi').replace('H₂O','nước')
    t=re.sub(r'(\d+)x\b',r'\1 lần',t);t=re.sub(r'(?<=\d) ?- ?(?=\d)',' trừ ',t);t=re.sub(r'(\d+)/(\d+)',r'\1 phần \2',t)
    t=re.sub(r'(?<=\d) : (?=\d)',' chia ' if ' = ' in t else ' ',t);t=re.sub(r'(\w+) : (?=\w)',r'\1, ',t)
    for a,b in(('×',' nhân '),('→',' cho ra '),('%',' phần trăm'),(' = ',' bằng '),(' + ',' cộng '),('/',' hoặc '),('&','và'),('(',', '),(')',', '),('"','')): t=t.replace(a,b)
    t=re.sub(r'\b([23])n\b',lambda m:{'2':'hai','3':'ba'}[m[1]]+' en',t)
    def w(m):
        s=m[0]
        if s in W: return W[s]
        if re.fullmatch(r'[AaBbDdXYO]{2,4}',s) and re.search('[A-Z]',s) or re.fullmatch('aa|bb|aabb|ab|[ACGTU]{3}',s): return ' '.join(AB.get(c.upper(),c)+(' nhỏ' if c in 'ab' else ' lớn' if lai and c in 'AB' else '') for c in s)
        if lai and s in ('a','b'): return AB[s.upper()]+' nhỏ'
        if lai and s in 'AB' and t[m.end():m.end()+1]!=':' and not t[:m.start()].endswith('Đáp án '): return AB[s]+' lớn'
        if re.fullmatch('[A-Z]',s): return AB.get(s,s)
        return s
    t=re.sub(r'm²|\w+',w,t);return re.sub(r'\s+',' ',re.sub(r'([,.;:])[ ,.;:]*(?=[,.;:])','',t)).strip()
if __name__=='__main__':
    k,n=int(sys.argv[1]),int(sys.argv[2])
    A=json.load(open(R+'/content/audio.json'));idx=O+f'/../../content/.tts{k}.json';done=json.load(open(idx)) if os.path.exists(idx) else {}
    m=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=V+'/vi_VN-vais1000-medium.onnx',tokens=V+'/tokens.txt',data_dir=V+'/espeak-ng-data'),num_threads=1),max_num_sentences=1))
    for key in sorted(A)[k::n]:
        t=norm(A[key],key);h=hashlib.md5(t.encode()).hexdigest();f=f'{O}/{key}.mp3'
        if done.get(key)==h and os.path.exists(f): continue
        a=m.generate(t,sid=0,speed=0.92);s=np.array(a.samples,dtype=np.float32);s=s/max(1e-6,abs(s).max())*.89
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(a.sample_rate),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','64k','-map_metadata','-1',f],input=s.tobytes(),check=True)
        done[key]=h;json.dump(done,open(idx,'w'))
    print('xong',k)
