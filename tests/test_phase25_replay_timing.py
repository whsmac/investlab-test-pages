import unittest
from scripts.phase25_replay_timing import rate_history, reconcile_editions, held_source_timing, paired_scores, release_interval, window_decisions, evidence_columns, snapshot_reference, retained_windows, first_windows, shared_editions, match_inputs, coverage_summary


class ReportTiming(unittest.TestCase):
    def test_rate_receipt_must_match_series_and_effective_day(self):
        cutoff = '2026-12-28'
        url = ('https://markets.newyorkfed.org/api/rates/secured/sofr/search.json'
               '?startDate=2026-12-24&endDate=2026-12-24&type=rate')
        receipt = dict(date='2026-12-24', url=url, kind='보고', afterSnapshotClose=True,
                       collectedAt='2026-12-28T22:31:30.640Z')
        def check(link):
            return rate_history(dict(asOf=cutoff, records={'sofr': [dict(receipt, url=link)]}), cutoff)
        self.assertEqual(check(url)['sofr'][0]['date'], '2026-12-24')
        for bad in (url.replace('2026-12-24', cutoff), url + '&startDate=' + cutoff,
                    url.replace('rates/secured/sofr', 'rp/results')):
            with self.assertRaises(ValueError):
                check(bad)

    def test_saved_wti_is_not_a_revision_until_the_close_is_final(self):
        meta = dict(file='quotes.json', ticker='CL=F', generatedOn='2026-12-30',
                    source='Yahoo Finance', kind='보고')
        pair = dict(previous=79.89, current=78.93, unit='USD/배럴')
        item = dict(meta, date='2026-12-29', previousDate='2026-12-28', pair=pair)
        row = dict(id='wti', verifiedInput=item)
        result = {'NDX': dict(indicators=[row])}
        base = dict(meta, id='wti', unit=pair['unit'], olderGeneratedOn='2026-12-29')
        a = dict(base, date=item['previousDate'], value=79.89, olderValue=79.89,
                 status='일치', uses={'NDX 현재 직전': 1})
        b = dict(base, date=item['date'], value=78.93, olderValue=80.39,
                 status='선물 종가 확정 전', uses={'NDX 현재 입력': 1})
        replay = dict(editionCheck=[a, b], periods={})
        self.assertEqual(reconcile_editions(replay, result), {'일치': 1, '선물 종가 확정 전': 1})
        self.assertIn('2026-12-29 관측분 선물 종가 확정 전', row['editionNote'])
        for change in [dict(status='보고값 차이'), dict(value=80.39), dict(ticker='CL'),
                       dict(uses={'NDX 현재 입력': 2}), dict(source='Yahoo')]:
            with self.assertRaises(ValueError):
                reconcile_editions(dict(replay, editionCheck=[a, dict(b, **change)]), result)
        with self.assertRaises(ValueError):
            reconcile_editions(dict(replay, editionCheck=[a, b, b]), result)

    def test_held_period_is_not_a_release_date(self):
        source = dict(source='Farside', checked='2026-12-29', url='https://farside.co.uk/')
        held = dict(first='2024-01-11', date='2026-12-24', checked=source['checked'],
                    sources=[source], reason='공란 제외', kind='보관 대조 집계')
        item = dict(id='btc_etf', verifiedInput=None, reviewRoute='비교 보류', heldEvidence=held)
        self.assertEqual(evidence_columns(item, '2026-12-29')[0], '2024-01-11 ~ 2026-12-24')
        with self.assertRaises(ValueError):
            evidence_columns(item, '2026-12-28')
        text = held_source_timing(held)
        self.assertIn('대조 2026-12-29', text)
        self.assertNotIn('보도 2026-12-29', text)

    def test_prior_review_does_not_borrow_later_source_or_kind(self):
        review = dict(date='2026-12-16', checked='2026-12-25', source='CFTC',
                      note='선물 포지션 보고', url='https://www.cftc.gov/')
        item = dict(verifiedInput=None, reviewRoute='기준일 이후 보류', priorReview=review,
                    release={'published': '2026-12-29'}, referenceKind='추정', source='ICI')
        fields = evidence_columns(item, '2026-12-28')
        self.assertEqual(fields[0], review['date'])
        self.assertIn('수치 보류', fields[1])
        self.assertNotIn('추정', fields[2])
        self.assertEqual(fields[3:5], [review['source'], review['url']])
        self.assertIn('2026-12-25 확인', fields[-1])
        self.assertIn('2026-12-29 발표', fields[-1])

    def test_common_errors_require_identical_calendar_and_shared_input(self):
        binding = dict(ticker='SPX', file='index.json', generatedOn='2026-01-31')
        decision = dict(binding, previousValue=104, value=105, unit='pt')
        symbols = ('NDX', 'SPX')
        results = {s: dict(indicators=[dict(id='index', verifiedInput=dict(binding, pair={'unit': 'pt'}))])
                   for s in symbols}
        periods = {p: {} for p in ('prior', 'recent')}
        for s in symbols:
            periods['prior'][s] = dict(windows=[], scores=[dict(n=0, hits=0)])
            dates = [f'2026-01-{i:02}' for i in (5, 6, 7, 8, 9, 12, 13, 14, 15, 16)]
            w = dict(asOf='2026-01-02', through=dates[-1], sessions=dates, base=105, reported=100,
                     decisions={'index': decision.copy()},
                     predictions=[dict(estimate=102, evidence=[dict(id='index', date='2026-01-02')])])
            periods['recent'][s] = dict(windows=[w], scores=[dict(n=1, hits=1, mapePct=2)], flatMapePct=5)
        score = paired_scores(results, periods)['NDX']
        self.assertEqual((score['common'], score['lowerError'], score['hits']), (1, 1, 1))
        w['sessions'][0] = '2026-01-04'
        with self.assertRaisesRegex(ValueError, 'calendars'):
            paired_scores(results, periods)
        w['sessions'][0] = '2026-01-05'
        w['decisions']['index']['value'] = 104
        with self.assertRaisesRegex(ValueError, 'shared input'):
            paired_scores(results, periods)
        periods['recent']['SPX'] = periods['prior']['SPX']
        only = paired_scores(results, periods)['NDX']
        self.assertIsNone(only['mapePct'])
        self.assertFalse(only['windows'][0]['common'])

    def test_release_intervals_do_not_count_same_day_or_repeat_a_document(self):
        doc = dict(published='2026-12-09', url='https://example.org/release', observations=['2026-12-09'])
        reports = [doc, dict(doc), dict(doc, published='2026-12-20')]
        self.assertEqual(release_interval(reports, None, '2026-12-09'), ([], 1))
        self.assertEqual(release_interval(reports, '2026-12-09', '2026-12-14'), ([doc], 0))
        self.assertEqual(release_interval(reports, '2026-12-14', '2026-12-18'), ([], 0))
        future = dict(doc, observations=['2026-12-15'])
        self.assertEqual(release_interval([future], None, '2026-12-14'), ([], 0))
        self.assertEqual(release_interval([future], '2026-12-14', '2026-12-16'), ([future], 0))

    def test_window_bindings_reject_wrong_ticker_and_missing_exclusion(self):
        binding = dict(ticker='USDKRW', file='portfolio-public-history.json', generatedOn=None)
        inputs = {'fx': dict(binding, pair={'unit': 'KRW/USD'})}
        decision = dict(binding, previousValue=1300, value=1310, unit='KRW/USD')
        w = dict(predictions=[dict(evidence=[dict(id='fx', date='2026-12-24')])],
                 decisions={'fx': decision, 'other': dict(excluded='이력 없음')})
        ids = {'fx', 'other'}
        self.assertEqual(set(window_decisions(w, inputs, ids)), {'fx'})
        decision['ticker'] = 'KRW=X'
        with self.assertRaises(ValueError):
            window_decisions(w, inputs, ids)
        decision['ticker'] = 'USDKRW'
        del w['decisions']['other']
        with self.assertRaises(ValueError):
            window_decisions(w, inputs, ids)

    def test_fx_reference_and_monthly_graph_keep_their_own_dates(self):
        cutoff = '2026-12-29'
        quote = dict(date=cutoff, source='Yahoo Finance KRW=X', path='recent-usdkrw-history.json',
                     kind='보고', status='참고값 대조')
        item = dict(id='usdkrw', verifiedInput=dict(date='2026-12-24'), reviewRoute='별도 보관값',
                    supplementalCheck=quote, snapshotReference=dict(date=cutoff))
        self.assertIn('대체 제외', evidence_columns(item, cutoff)[-1])
        quote['date'] = '2026-12-24'
        with self.assertRaises(ValueError):
            evidence_columns(item, cutoff)
        item.update(id='cpi_core', verifiedInput=None, reviewRoute='그래프',
                    chartCheck=dict(quote, date='2026-11-01', source='BLS', path='https://www.bls.gov/'),
                    snapshotReference=dict(date='2026-11'))
        self.assertEqual(evidence_columns(item, cutoff)[:2], ['2026-11', '관측월'])

    def test_cutoff_separates_disputed_and_future_quotes(self):
        cutoff = '2026-12-29'
        old = dict(date=cutoff, kind='보고', display='12점', source='A', links=['https://a.org/'])
        ref = dict(date='2026-12-31', afterCutoff=True, earlier=old, display='19점')
        self.assertEqual(snapshot_reference(ref, cutoff)['display'], '12점')
        self.assertIsNone(snapshot_reference(dict(ref, earlier=None), cutoff))
        with self.assertRaises(ValueError):
            snapshot_reference(dict(ref, afterCutoff=False), cutoff)
        old['disagreement'] = ['A', 'B']
        self.assertIsNone(snapshot_reference(ref, cutoff)['display'])
        old['date'] = '2026-12-30'
        with self.assertRaises(ValueError):
            snapshot_reference(ref, cutoff)

    def test_retained_windows_are_separate_from_forecast(self):
        end, cutoff = '2023-11-15', '2025-01-30'
        gap = dict(asOf=cutoff, first='2023-11-16', ticker='^TNX', ends=[end],
                   total=20, comparable=9, required=10, short=1, stale=10, discontinuous=0)
        item = dict(id='us10y', label='10년물', shortages=[gap])
        periods = {'prior': {symbol: dict(indicators=[item]) for symbol in ('NDX', 'SPX')}}
        row = dict(id='us10y', ticker='^TNX', first=gap['first'], savedFirst=end, end=end,
                   hold='직전 관측 없음', windows=[dict(symbol=s, asOf=cutoff) for s in periods['prior']])
        saved = dict(source='Yahoo Finance', edition='2026-12-29', kind='보고',
                     unique=1, occurrences=2, rows=[row])
        def check():
            return retained_windows(periods, saved)['windows']
        self.assertEqual([w['holds']['직전 관측 없음'] for w in check()], [1, 1])
        for change in (dict(ticker='CL=F'), dict(windows=row['windows'][:1]),
                       dict(windows=row['windows'] * 2), dict(hold='보관 이력 시작 전')):
            with self.assertRaises(ValueError):
                retained_windows(periods, dict(saved, rows=[dict(row, **change)]))
        del row['hold']
        row.update(savedFirst='2023-11-14', pair=dict(previous=4, current=4.1,
                   **{'from': '2023-11-14', 'to': end}))
        for w in check():
            self.assertEqual((w['independentPairs'], w['missingToThreshold']), (1, 1))
        row['pair']['to'] = '2023-11-16'
        with self.assertRaises(ValueError):
            check()

    def test_boundary_and_repeated_edition(self):
        record = dict(date='2026-04-01', published='2026-04-10', source='Nasdaq',
                      url='https://www.nasdaq.com/', kind='보고/추정')
        cutoffs = ['2026-04-10', '2026-04-24']
        records = [record, record, dict(record, date='2026-04-02'),
                   dict(record, published='2026-04-24')]
        first, last = first_windows(records, cutoffs, '2026-04-30')
        self.assertEqual(first['observations'], ['2026-04-01', '2026-04-02'])
        self.assertEqual(first['firstLaterCutoff'], cutoffs[1])
        self.assertIsNone(last['firstLaterCutoff'])
        rows = [dict(id=k, label=k, datedReports=[first, last]) for k in ('a', 'b')]
        shared = shared_editions({s: dict(indicators=rows) for s in ('NDX', 'SPX')})
        self.assertEqual(len(shared), 2)
        self.assertEqual(shared[0]['indicators'], {'a': 'a', 'b': 'b'})
        with self.assertRaises(ValueError):
            first_windows([dict(record, date='2026-04-11')], cutoffs, '2026-04-30')

    def test_only_policy_decisions_can_precede_effective_date(self):
        record = dict(date='2026-12-10', published='2026-12-09', source='Federal Reserve',
                      url='https://www.federalreserve.gov/', kind='보고', publicationKind='결정일 · 관측일은 효력일')
        args = ([record], ['2026-12-09', '2026-12-10'], '2026-12-29')
        self.assertEqual(first_windows(*args, 'fed_target_range')[0]['firstLaterCutoff'], '2026-12-10')
        with self.assertRaises(ValueError):
            first_windows(*args, 'sofr')

    def test_report_date_is_not_an_observation(self):
        record = dict(date=None, published='2026-12-04', source='Longbridge',
                      url='https://longbridge.com/', kind='추정/전망', publicationKind='보도 · 전망 · 산정일 미확인')
        args = ([record], ['2026-12-04', '2026-12-14'], '2026-12-29')
        edition, = first_windows(*args, 'nasdaq100_growth_margin')
        self.assertEqual(edition['observations'], [])
        self.assertEqual(edition['firstLaterCutoff'], '2026-12-14')
        with self.assertRaises(ValueError):
            first_windows(*args, 'sofr')
        record.pop('publicationKind')
        with self.assertRaises(ValueError):
            first_windows(*args, 'nasdaq100_growth_margin')

    def test_snapshot_input_drift(self):
        pair = dict(previous=1339.2, current=1333.06, unit='KRW/USD')
        binding = dict(file='portfolio-public-history.json', ticker='USDKRW')
        common = dict(date='2026-12-24', source='Federal Reserve H.10 DEXKOUS', kind='보고', pair=pair)
        row = dict(id='usdkrw', role='직접 입력', binding=binding, previous='2026-12-23', **common)
        snapshot = dict(asOf='2026-12-29', model='트래커 방향 합의 v3', rows=[row])
        item = dict(previousDate=row['previous'], generatedOn=None, **binding, **common)
        current = dict(asOf=snapshot['asOf'], model='consensus', inputs={'usdkrw': item})
        self.assertEqual(match_inputs(snapshot, current)['usdkrw'], item)
        for change in [dict(pair=dict(pair, current=1337.14)), dict(pair=dict(pair, unit='USD')),
                       dict(file='recent-usdkrw-history.json'), dict(ticker='KRW=X'),
                       dict(previousDate='2026-12-22'), dict(generatedOn='2026-12-23')]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                match_inputs(snapshot, dict(current, inputs={'usdkrw': dict(item, **change)}))

    def test_coverage_is_exclusive_and_counts_zero_quotes(self):
        rows = [dict(id=str(i), verifiedInput=None, referenceDate='2026-12-29',
                     chartCheck=dict(value=0, unit='pt', url='https://example.org/'),
                     supplementalCheck=None, reportCheck=None, heldEvidence=None,
                     datedReports=[]) for i in range(47)]
        rows[0]['verifiedInput'] = {'date': '2026-12-29'}
        result = dict(indicators=rows)
        summary = coverage_summary(result)
        self.assertEqual(summary['direct'], 1)
        self.assertEqual(summary['routes'], {'그래프': 47})
        rows[1]['heldEvidence'] = {'reason': 'conflict'}
        with self.assertRaises(ValueError):
            coverage_summary(result)
        rows[1]['heldEvidence'] = None
        rows[1]['chartCheck'] = None
        result['referenceAsOf'] = '2026-12-28'
        rows[1].update(referenceAfterCutoff=True, referenceDate='2026-12-23',
                       referenceUrl='https://example.org/ici', source='ICI', referenceKind='추정',
                       release={'published': '2026-12-29'})
        self.assertEqual(coverage_summary(result)['routes']['기준일 이후 보류'], 1)
        evidence = evidence_columns(rows[1], result['referenceAsOf'])
        self.assertIsNone(evidence[0])
        self.assertIn('2026-12-29', evidence[-1])
        rows[1]['release']['published'] = '2026-12-27'
        with self.assertRaises(ValueError):
            coverage_summary(result)
        with self.assertRaises(ValueError):
            coverage_summary(dict(indicators=[rows[0], rows[0], *rows[2:]]))
