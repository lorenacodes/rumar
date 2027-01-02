"""Lê a legenda completa e a fala transcrita (ASR do próprio TikTok, pt) de vídeos públicos,
   para achar preços ditos em voz alta (D-195). Sem custo, sem chave. Uso:
   python3 -I tools/dados/tiktok-fala.py <url> [<url> ...]
   Só leitura de páginas públicas; respeita pausa de 1,5 s entre vídeos."""
import sys, re, json, subprocess, time, html
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
def get(u):
    return subprocess.run(["curl","-sL","--max-time","25","-A",UA,u],capture_output=True).stdout.decode('utf-8','ignore')
for url in sys.argv[1:]:
    s=get(url)
    m=re.search(r'"desc":"((?:[^"\\]|\\.)*)"',s)
    desc=json.loads('"'+m.group(1)+'"') if m else ''
    subs=re.search(r'"subtitleInfos":(\[.*?\])',s)
    asr=''
    if subs:
        try:
            for it in json.loads(subs.group(1)):
                if it.get('LanguageCodeName','').startswith('por'):
                    v=get(it['Url'])
                    asr=' '.join(l for l in v.splitlines() if l and '-->' not in l and l!='WEBVTT' and not l.isdigit())
                    break
        except Exception as e: asr='ERR '+str(e)
    print('=====',url); print('DESC:',desc); print('FALA:',asr); print()
    time.sleep(1.5)
