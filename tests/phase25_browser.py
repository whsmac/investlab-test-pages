"""Run with python tests/phase25_browser.py [unpacked Pages data directory].
Use --core for screens 08–14 without switching to historical model variants.
The archived 2026-12-29 fixture tests its original eligibility window.
"""
import sys
import json
from playwright.sync_api import sync_playwright
from datetime import datetime,timedelta,timezone
from pathlib import Path
import math
base='http://127.0.0.1:8765/'
# Match the UTC cutoff enforced by the benchmark reader even after KST midnight.
today=datetime.now(timezone.utc).date()
rows=[dict(ticker=t,source_symbol=s,date=str(today-timedelta(days=1249-i)),close=v+1.1*i+135*math.sin(i*.56)+52*math.sin(i*.85),currency='USD',unit='index_points',price_basis='index_close') for t,s,v in [('NDX','^NDX',21000),('SPX','^GSPC',5000)] for i in range(1250)]
calls=[]
published=next((Path(a) for a in sys.argv[1:] if a!='--core'),None)
def serve(route):
 u=route.request.url
 if u.startswith(base):
  p=Path(u[len(base):].split('?')[0])
  if p.is_file():return route.fulfill(path=p)
 elif published and u.startswith("https://whsmac.github.io/investlab-test-pages/data/"):
  if u.endswith("market-index-benchmarks.json"):calls.append(u)
  return route.fulfill(path=published/u.split("/")[-1],headers={"access-control-allow-origin":"*"})
 elif u.endswith("recent-usdkrw-history.json"):
  return route.fulfill(json=dict(format="PILOT_RECENT_FX_V1",source="Yahoo Finance KRW=X",database_writes=0,rows=[]),headers={"access-control-allow-origin":"*"})
 elif u.endswith("portfolio-public-history.json"):
  values=[dict(ticker=t,close=v,date=rows[-1]["date"],split_factor=1,as_traded_close=v) for t,v in [("USDKRW",1400),("TQQQ",60),("QLD",70)]]
  return route.fulfill(json=dict(format="PILOT_PUBLIC_HISTORY_V1",source="Yahoo Finance / Federal Reserve H.10 DEXKOUS",database_writes=0,rows=values),headers={"access-control-allow-origin":"*"})
 elif u.endswith("market-trends-public-review.json"):
  values=[dict(ticker="^TNX",source_symbol="^TNX",currency="USD",price_basis="unadjusted_close",trading_date=r["date"],close_price=r["close"]/5000) for r in rows[:1250]]
  return route.fulfill(json=dict(mode="MARKET_TRENDS_REVIEW_ONLY",source="Yahoo Finance",database_writes=0,writes_performed=0,row_count=len(values),observations=values),headers={"access-control-allow-origin":"*"})
 elif u.endswith('/data/market-index-benchmarks.json'):
  calls.append(u)
  return route.fulfill(json=dict(mode='BENCHMARK_REVIEW_ONLY',source='Yahoo Finance',database_writes=0,writes_performed=0,row_count=len(rows),observations=rows),headers={'access-control-allow-origin':'*'})
 route.abort()
def check_layout(page,screen):
 selectors={
  '08':('#panel','.forecast-side'),
  '09':('.pattern-chart','.pattern-case'),
  '10':('.strategy-chart','.strategy-result'),
  '11':('.risk-grid > details:not([open])','.risk-grid > details:not([open])'),
  '12':('.validation-chart','.validation-results'),
  '13':('.upload-panel','.report-panel'),
  '14':('.outlook-grid > article','.outlook-grid > article')
 }
 first,second=selectors[screen]
 left=page.locator(first).first
 right=page.locator(second).nth(int(first==second))
 values=page.locator('select').evaluate_all('els=>els.map(e=>e.value)')
 for width in [320,390,960,1440]:
  page.set_viewport_size(dict(width=width,height=900))
  a,b=left.bounding_box(),right.bounding_box()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(screen,width)
  assert (a['x']+a['width']<=b['x']+1 if width>=960 else a['y']+a['height']<=b['y']+1),(screen,width,a,b)
  assert page.locator('select').evaluate_all('els=>els.map(e=>e.value)')==values
 page.set_viewport_size(dict(width=320,height=740))

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(viewport=dict(width=320,height=740))
 if published:
  generated=json.loads((published/'market-index-benchmarks.json').read_text())['generated_on']
  if generated=='2026-12-29':
   print('Offline browser replay of 2026-12-29 published model context')
   p.clock.set_fixed_time('2026-12-29T23:55:00Z')
 p.route('**/*',serve)
 p.on('pageerror',lambda e:print(e))
 p.on('console',lambda m: print(m.text[:150]) if m.type in ['error','warning'] else None)
 p.set_default_timeout(15000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(e))
 p.goto(base+'market-forecast.html')
 p.wait_for_selector('polyline')
 check_layout(p,'08')
 if published:
  actual=json.loads((published/"market-index-benchmarks.json").read_text())["observations"]
  latest=max((r for r in actual if r["ticker"]=="NDX"),key=lambda r:r["date"])
  assert p.inner_text("#level")==format(float(latest["close"]),",.2f")
 for n in ['09','10','11','12','13','14']:
  p.goto(base+'phase25.html#'+n)
  p.wait_for_function('n=>document.querySelector("h1").textContent.startsWith(n)',arg=n)
  p.wait_for_function('document.querySelector("[role=status]").textContent===""')
  if n in ['09','10','11','12']:p.wait_for_selector('canvas')
  check_layout(p,n)
  if n=='12':
   # Controls must update the validation matrix after filtering unclosed prices.
   term=p.locator('#forecastHorizon')
   prior_term=term.input_value()
   prior_model=p.locator('#algorithm').input_value()
   term.select_option('60')
   p.locator('#algorithm').select_option(index=1)
   active=p.locator('.candidate-grid button[aria-pressed="true"]')
   assert active.count()==1 and '3개월' in active.get_attribute('aria-label')
   assert active.get_attribute('aria-label').startswith(p.locator('#algorithm option:checked').inner_text())
   term.select_option(prior_term)
   p.locator('#algorithm').select_option(prior_model)
  if n=='09':
   assert p.locator('canvas').count()==2
   p.locator('#app select').nth(1).select_option('3')
  if n=='10':
   p.get_by_text('포트폴리오 입력 및 비용 가정 · 제안',exact=True).click()
   p.locator('input').first.fill('5')
   p.get_by_text('다시 계산').click()
   p.wait_for_selector('text=추정 손익')
   p.locator('form').last.locator('select').first.select_option('price')
   p.locator('form').last.locator('input').first.fill("999999")
   p.get_by_text('단계 추가').click()
   p.wait_for_selector('[role=alert]')
  if n=='11':
   assert '하락 사례' in p.inner_text('main')
   assert p.locator('header #view').input_value()=='11'
   p.locator('.indicator-shortcut').click()
   cards=p.locator('.route-overview button:visible')
   assert cards.count()==47
   buttons=p.locator('.route-filters button')
   for button in buttons.all():
    button.click()
    assert int(button.inner_text().split()[-1])==cards.count()
   assert p.locator('.route-reset').is_visible()
   p.locator('.route-reset').click()
   assert cards.count()==47 and p.locator('.route-reset').is_hidden()
   search=p.locator('.route-finder input')
   search.fill('usdkrw')
   assert cards.count()==1 and buttons.first.inner_text()=='전체 1'
   if published and generated in ('2026-12-29','2026-12-30'):
    conflicts=p.locator('summary').filter(has_text='출처 충돌 상세').first
    conflicts.click()
    entries=conflicts.locator('..').locator('p')
    entries.first.wait_for()
    def conflict_hosts(name):
     links=entries.filter(has_text=name).locator('a')
     return links.evaluate_all('es=>es.map(e=>e.hostname)')
    assert 'fred.stlouisfed.org' in conflict_hosts('필라델피아 반도체 SOX')
    assert len(conflict_hosts('필라델피아 반도체 SOX'))==2
    assert ('www.coinboss.com' in conflict_hosts('비트코인 ETF'))==(generated=='2026-12-30')
    assert ('littlebirdtrading.com' in conflict_hosts('CME 나스닥100'))==(generated=='2026-12-30')
    conflicts.click()
    for term,expected in [('FGScore','cnn_fear_greed'),('2026-11-13 LSEG','sp500_forward_pe'),
                          ('^TNX','us10y'),('^GSPC','sp500'),('^NDX','nasdaq100'),('CL=F','wti')]:
     search.fill(term)
     assert cards.count()==1 and cards.first.get_attribute('data-id')==expected,term
    if generated=='2026-12-30':
     for term,expected in [('6개월 출처 충돌','sox'),('종가 후 수집','sofr'),
                           ('종가 전 공개 미확인','gpu_price')]:
      search.fill(term)
      card=p.locator('.route-overview button[data-id="'+expected+'"]')
      assert card.is_visible() and term in card.text_content()
      card.click()
      assert term in p.locator('.route-value small').text_content()
      p.locator('.indicator-shortcut').click()
     search.fill('종가 후 수집')
     assert cards.count()==3
     assert buttons.filter(has_text='기준 종가 이후').inner_text()=='기준 종가 이후 0'
    for code,change in [('cpi_headline','+1.0%p'),('cpi_core','+0.3%p')]:
     search.fill(code)
     card=p.locator('.route-overview button[data-id="'+code+'"]')
     assert '전월 공표 공백' in card.locator('.route-hold').text_content()
     note=card.locator('.route-secondary').text_content()
     assert change in note and '전년 동월비' in note
     card.click()
     assert p.locator('.route-value .route-secondary').text_content()==note
     p.locator('.indicator-shortcut').click()
    if generated=='2026-12-30':
     search.fill('dram_price')
     p.locator('.route-overview button[data-id="dram_price"]').click()
     assert '직전 자료는 출처·호가 시각이 달라 제외' in p.locator('.route-detail article').text_content()
     assert not p.locator('.route-value .route-prior').count()
     p.locator('.indicator-shortcut').click()
    search.fill('market-index-benchmarks.json')
    assert set(cards.evaluate_all('els=>els.map(e=>e.dataset.id)'))=={'sp500','nasdaq100'}
   search.fill('no-such-indicator')
   assert cards.count()==0
   p.locator('.route-reset').click()
   assert cards.count()==47 and not search.input_value()
   cards.first.click()
   p.get_by_text('↑ 지표 목록으로',exact=True).click()
   expected=cards.nth(2).get_attribute('data-id')
   cards.nth(1).click()
   p.locator('.route-steps button').last.click()
   p.locator('.indicator-shortcut').click()
   current=p.locator('.route-overview button[aria-current=true]')
   assert current.get_attribute('data-id')==expected
   assert current.locator('b').text_content()==p.locator('.route-value strong').first.text_content()
   search.fill(expected)
   for symbol in ['SPX','NDX']:
    p.locator('.route-finder .route-indices').get_by_text(symbol,exact=True).click()
    assert search.input_value()==expected and current.is_visible()
    assert current.get_attribute('data-id')==expected
    assert current.locator('b').text_content()==p.locator('.route-value strong').first.text_content()
   if published and generated in ('2026-12-29','2026-12-30'):
    search.fill('sofr')
    p.locator('.route-overview button[data-id="sofr"]').click()
    receipt=p.locator('.reference-plot details')
    assert not receipt.evaluate('d=>d.open')
    receipt.locator('summary').click()
    dates=receipt.locator('select')
    if generated=='2026-12-29':
     receipt.get_by_text('비교 기준 · 2026-12-24',exact=True).click()
     switch=p.locator('.route-indices').last
     switch.get_by_text('SPX',exact=True).click()
     assert dates.locator('option:checked').text_content().startswith('2026-12-24')
     receipt.get_by_text('돌아가기 · 2026-12-28',exact=True).click()
     assert dates.locator('option:checked').text_content().startswith('2026-12-28')
     switch.get_by_text('NDX',exact=True).click()
    dates.select_option(index=0)
    proof=receipt.locator('a').first
    original=(proof.text_content(),proof.get_attribute('href'))
    switch=p.locator('.route-indices').last
    switch.get_by_text('SPX',exact=True).click()
    assert dates.is_visible() and dates.input_value()=='0'
    assert (proof.text_content(),proof.get_attribute('href'))==original
    receipt.locator('summary').click()
    switch.get_by_text('NDX',exact=True).click()
    assert not receipt.evaluate('d=>d.open')
  if n=='13':
   # Local-only client for the archive test. Network routes remain intercepted.
   p.evaluate("""()=>{
    const id='10000000-0000-0000-0000-000000000001';
    localStorage.setItem('investlab_shared_data_auth_v1',JSON.stringify({user:{id}}));
    localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_fixture'}));
    const rows=[];
    window.supabase={createClient:()=>({
     auth:{getUser:async()=>({data:{user:{id}}})},
     rpc:async(name,{items,mode,expected_owner})=>{
      if(name!=='investlab_phase25_archive'||mode!=='personal'||expected_owner!==id)throw Error();
      rows.push(...items.map(payload=>({payload,access_mode:mode,owner_id:id})));
      return {data:items.length};
     },
     from:table=>{if(table!=='investlab_phase25_uploads')throw Error();
      return {select(){return this},eq(){return this},order(){return this},range:async()=>({data:rows,count:rows.length})};}
    })};
   }""")
   p.locator('input[type=file]').set_input_files(dict(name='sample.txt',mimeType='text/plain',buffer=b'local text'))
   p.locator('fieldset select').first.select_option('news')
   p.get_by_label('출처 또는 기관명').fill('Source')
   p.locator('input[type=date]').first.fill(rows[-1]['date'])
   assert '전체 회원에게 원문 공유' in p.locator('form button').first.inner_text()
   p.get_by_label('개인용 · 전체 회원에게 공유하지 않음').check()
   p.locator('form button').first.click()
   p.wait_for_selector('text=DB 보관 완료')
   p.get_by_text('이 탭에서만 제거',exact=True).click()
   p.get_by_text('내 보관함 · 계정 전용',exact=True).click()
   p.get_by_text('보관 자료 조회',exact=True).click()
   p.get_by_text('이 탭에 반영',exact=True).click()
   assert p.get_by_text('개인용 · 공유 제외',exact=True).is_visible()
   assert p.get_by_text('자료 선택',exact=True).count()==0
   with p.expect_download() as backup:
    p.get_by_text('개인 백업 저장',exact=True).click()
   payload=json.loads(Path(backup.value.path()).read_text())
   assert payload['format']=='InvestLab-25-private' and payload['items'][0]['personal']
   assert payload['items'][0]['body']=='local text'
   # Restore in an empty tab. The stub accepts only a private archive RPC.
   p.get_by_text('이 탭에서만 제거',exact=True).click()
   p.locator('input[type=file]').set_input_files(dict(name='backup.json',mimeType='application/json',buffer=json.dumps(payload).encode()))
   p.locator('form button').first.click()
   p.wait_for_selector('text=신규 자료 전체 개인용 보관')
   assert p.get_by_text('개인용 · 공유 제외',exact=True).is_visible()
   assert p.get_by_text('자료 선택',exact=True).count()==0
  if n=='14':
   assert p.locator("a[href^='https://www.goldmansachs.com/']").count()==2
   p.get_by_text('나스닥100 EPS 성장률 전망',exact=False).first.click()
   assert '2027년 1분기 · EPS 성장률 35% 추정' in p.inner_text('main')
   assert '2027년 2분기 · EPS 성장률 13% 추정' in p.inner_text('main')
   assert p.locator("a[href^='https://www.nasdaq.com/']").count()==2
   p.locator("input[type=date]").fill(rows[-1]["date"])
   p.locator("input[type=date]").blur()
   p.wait_for_selector('text=sample.txt')
   p.locator('input[type=number]').fill('2')
   p.get_by_text('조건 추가').click()
   p.wait_for_selector('text=삭제')
  for width in [320,390,1280]:
   p.set_viewport_size(dict(width=width,height=740))
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),n
  print(n,'passed')
 if '--core' in sys.argv:
  assert not errors,errors
  b.close()
  sys.exit(0)
 p.goto(base+"market-forecast.html")
 p.wait_for_selector("#tradeAlert")
 assert "TQQQ" in p.inner_text("#tradeAlert")
 assert p.evaluate("JSON.parse(localStorage.getItem('investlab.25.issued.v1')).length")==1
 p.select_option("#algorithm","tracker")
 assert "트래커" in p.text_content("#method")
 assert p.evaluate("JSON.parse(localStorage.getItem('investlab.25.issued.v1')).length")==2
 headline=p.inner_text("#headline").split(" · ")[0]
 matched="marketDay=" in p.locator("#news").get_attribute("href")
 p.click("#news")
 p.wait_for_load_state("networkidle")
 if matched:
  assert p.url.endswith("#14") and headline in p.locator(".briefing-grid").inner_text()
 else:assert p.url.endswith("news-briefing.html")
 assert not errors,errors
 assert len(calls)==(9 if matched else 8),len(calls)
 for n in ['09','10','11','12']:
  p.goto(base+'phase25.html#'+n)
  p.wait_for_function('n=>document.querySelector("h1").textContent.startsWith(n)',arg=n)
  p.wait_for_selector('canvas')
  if n!='12':assert p.locator('main > label select').input_value()=='tracker'
  if n=='10':
   p.get_by_text('포트폴리오 입력 및 비용 가정 · 제안',exact=True).click()
   p.get_by_text('본인 원장 읽기',exact=True).click()
   p.get_by_text('기존 로그인과 원장 자료를 확인할 수 없습니다.',exact=False).wait_for()
   assert not p.locator('[role=alert]').count()
  if n=='11':
   if published:assert '트래커 입력 4/47' in p.inner_text('main')
   else:assert '트래커 입력' in p.inner_text('main')
  if n=='12':assert len(p.locator('#app select').first.locator('option').all())==2
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print(n,'tracker passed')
 assert not errors,errors
 assert len(calls)==(13 if matched else 12)
 p.goto(base+"market-forecast.html")
 p.select_option("#algorithm","balanced")
 assert "축별 균형 v2" in p.text_content("#method")
 p.goto(base+"phase25.html#11")
 p.wait_for_selector("canvas")
 if published:assert "트래커 입력 5/47" in p.inner_text("main")
 p.locator("summary").filter(has_text="트래커 입력").click()
 assert "정산가격 1.059721 표시 단위 미확인" in p.inner_text("main")
 p.get_by_text("본인 1.5 보관 이력 대조",exact=False).first.click()
 p.get_by_text("본인 보관 자료 읽기").click()
 p.get_by_text("기존 로그인과 보관 자료를 확인할 수 없습니다.").wait_for()
 p.goto(base+"phase25.html#12")
 p.wait_for_function('()=>document.querySelector("h1").textContent.startsWith("12")')
 p.wait_for_selector("canvas")
 assert p.locator("#app select").first.locator("option").count()==3
 assert not errors,errors
 print("balanced and signed-out archive passed")
 p.goto(base+"market-forecast.html")
 p.select_option("#algorithm","consensus")
 assert "방향 합의 v3" in p.text_content("#method")
 assert "반영 비율" in p.text_content("#method")
 for n in ['09','10','11','12']:
  p.goto(base+'phase25.html#'+n)
  p.wait_for_function('n=>document.querySelector("h1").textContent.startsWith(n)',arg=n)
  p.wait_for_selector('canvas')
  if n!='12':assert p.locator('main > label select').input_value()=='consensus'
  else:
   assert p.locator('#app select').first.locator('option').count()==4
   assert '방향 합의 v3' in p.locator('#app select').first.input_value()
   p.get_by_text("발행 당시 입력 근거",exact=False).first.click()
   if published:assert 'Federal Reserve H.10' in p.inner_text('main')
  p.set_viewport_size(dict(width=320,height=740))
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),n
 assert not errors,errors
 print("v3 08-12 and issue provenance passed")
 for algorithm,version,count,detail,source in [
  ('contextual',4,11,'주간 일평균 증감','Yahoo Finance ^VIX'),
  ('sentiment',5,12,'원점수 미확정','FearGreedFlow'),
  ('scenario',6,16,'범용 DRAM 계약가격 전망','TrendForce'),
  ('earnings',7,17,'매출 성장률 9.9%','FactSet'),
  ('retail',8,18,'2025 연간 289.5','보도일 2026-12-23'),
  ('margin',9,19,'FINRA 월말 고객 차변잔고','FINRA Margin Statistics'),
  ('spot',10,19,'DRAM 현물 호가','TrendForce / DRAMeXchange'),
  ('quarterly',11,20,'성장률 변화 -22%p','발표월 2026-10'),
  ('sentimentPair',12,21,'Alternative.me 가상자산 심리 13 → 12점','Extreme Fear')]:
  p.goto(base+'market-forecast.html')
  p.wait_for_selector('polyline')
  before=p.evaluate("JSON.parse(localStorage.getItem('investlab.25.issued.v1')).length")
  p.select_option('#algorithm',algorithm)
  if published:
   assert f'{count}/47개 활용' in p.text_content('#method')
   assert p.evaluate("JSON.parse(localStorage.getItem('investlab.25.issued.v1')).at(-1).inputs.length")==count
   for n in ['09','10','11','12']:
    p.goto(base+'phase25.html#'+n)
    p.wait_for_function('n=>document.querySelector("h1").textContent.startsWith(n)',arg=n)
    p.wait_for_selector('canvas')
    if n!='12':assert p.locator('main > label select').input_value()==algorithm
    if n=='11':
     p.get_by_text(f'트래커 입력 {count}/47',exact=False).first.click()
     assert detail in p.inner_text('main')
     assert 'undefined' not in p.inner_text('main')
    if n=='12':
     p.get_by_text(f'발행 당시 입력 근거 {count}개').click()
     assert source in p.inner_text('main')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),n
  else:
   assert p.is_visible('#missing') and f'v{version} 보류' in p.inner_text('#missing')
   assert p.evaluate("JSON.parse(localStorage.getItem('investlab.25.issued.v1')).length")==before
  assert not errors,errors
  print(f"v{version} current signals passed")
 p.wait_for_load_state('networkidle')
 p.close()
 b.close()
