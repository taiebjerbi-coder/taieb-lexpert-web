-- ============================================================================
-- Optional Demo Seed Data for Cabinet d'Expertise Taieb Jerbi Back Office
-- Run this ONLY if you want sample dossiers, clients, and calendar events
-- to explore the Back Office right after migration.
-- ============================================================================

INSERT INTO public.dossiers (
  id, tenant_id, case_number, court_id, chamber_ar, chamber_fr,
  appointing_judge, subject_ar, subject_fr, state, template_id,
  is_three_expert_panel, notified_at, recusal_deadline_at, mission_deadline_at,
  provision_status, provision_amount_tnd, conflict_status,
  mission_questions_json, parcel_location_ar, parcel_location_fr
)
VALUES
  (
    'dos-2026-1563',
    'tenant-cabinet-taieb-jerbi-01',
    '1563/26',
    'tn-first_instance-098',
    'الدائرة المدنية',
    'Chambre Civile',
    'القاضي المقرر',
    'معاينة مضرة جوار وبناء ملاصق — كركر',
    'Constat trouble de voisinage et mur mitoyen — Kerker',
    'ACTIVE_INVESTIGATION',
    'tpl-civil-damage',
    false,
    now() - interval '12 days',
    now() - interval '7 days',
    now() + interval '16 days',
    'CABINET_CLEARED',
    650.000,
    'CLEAR',
    '["التوجه إلى محل النزاع وتشخيص المضرة المنسوبة للحائط الملاصق.","إعداد رسم بياني هندسي وتقدير كلفة الإصلاح."]'::jsonb,
    'الذهابة، كركر',
    'Zone Dhahaba, Kerker'
  ),
  (
    'dos-2026-26506',
    'tenant-cabinet-taieb-jerbi-01',
    '26506/25',
    'tn-appeal-123',
    'الدائرة المدنية الاستئنافية',
    'Chambre Civile d''Appel',
    'المستشار المقرر',
    'تقويم وتوزيع منابات ورثة — ضيعة زياتين بقصور الساف',
    'Évaluation foncière et partage successoral — Ksour Essef',
    'PRE_REPORT_ISSUED',
    'tpl-estate-valuation',
    false,
    now() - interval '25 days',
    now() - interval '20 days',
    now() + interval '12 days',
    'REGISTRY_ESCROW',
    1200.000,
    'CLEAR',
    '["تشخيص العقار وتطبيق الحجج المدلى بها.","تقدير قيمة الأرضية وأصول الزيتون وتوزيع المنابات نقدا."]'::jsonb,
    'قصور الساف',
    'Ksour Essef'
  ),
  (
    'dos-2026-8821',
    'tenant-cabinet-taieb-jerbi-01',
    '8821/26',
    'tn-first_instance-098',
    'الدائرة الاستحقاقية',
    'Chambre Immobilière Civile',
    'رئيس الدائرة',
    'تشخيص عقار فلاحي وتقدير أصول زيتون — الجم',
    'Identification parcelle agricole & évaluation oléicole — El Jem',
    'NOTIFIED',
    'tpl-harvest-ownership',
    false,
    now() - interval '3 days',
    now() + interval '2 days',
    now() + interval '42 days',
    'UNPAID',
    950.000,
    'CONFIRMED_CONFLICT',
    '["التحقق من الحدود الأربعة والمساحة الجملية.","تقدير الصابة ومصاريف الجني 30%/40%."]'::jsonb,
    'الجم',
    'El Jem'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.clients (
  id, tenant_id, full_name, company_or_firm, category, status,
  cin_or_mf, phone, email, address, notes, private_consulting_client
)
VALUES
  (
    'cli-001', 'tenant-cabinet-taieb-jerbi-01',
    'Me Moncef Karoui', 'Cabinet d''Avocats Karoui & Associés', 'LAWYER', 'ACTIVE',
    'AV-TN-4410', '+216 73 000 114', 'm.karoui@barreau-exemple.tn',
    'Avenue Habib Bourguiba, Monastir',
    'Avocat régulier sur dossiers fonciers et partages successoraux.', false
  ),
  (
    'cli-002', 'tenant-cabinet-taieb-jerbi-01',
    'Héritiers Tahar Sahli', 'Indivision Familiale Sahli', 'INDIVIDUAL', 'ACTIVE',
    '00003184', '+216 98 000 318', 'famille.sahli@exemple.tn',
    'Route de la Plage, 5170 La Chebba',
    'Dossier d''évaluation foncière et partage de parcelles oléicoles.', false
  ),
  (
    'cli-003', 'tenant-cabinet-taieb-jerbi-01',
    'Société Al-Waha Développement Agricole', 'Al-Waha SARL', 'CORPORATE', 'CONFLICT_FLAGGED',
    '1498210/A/M/000', '+216 73 000 202', 'juridique@alwaha-exemple.tn',
    'Zone Industrielle, Sousse',
    'Client conseil privé (2024) — vigilance conflit d''intérêts requise.', true
  ),
  (
    'cli-004', 'tenant-cabinet-taieb-jerbi-01',
    'Coopérative Oléicole du Littoral', 'SMSA Oléicole', 'CORPORATE', 'ACTIVE',
    '1184290/C/M/000', '+216 97 000 612', 'direction@coop-oleicole-exemple.tn',
    'Route Sfax Km 8, 5170 La Chebba',
    'Évaluations de rendement oléicole et frais de récolte.', false
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.calendar_events (
  id, tenant_id, title_fr, title_ar, event_date, event_time,
  event_type, dossier_id, case_number, location, notes
)
VALUES
  (
    'cal-001', 'tenant-cabinet-taieb-jerbi-01',
    'Visite contradictoire sur site — Parcelle Kerker',
    'معاينة ميدانية حضورية — عقار كركر',
    to_char(now() + interval '2 days', 'YYYY-MM-DD'), '09:30',
    'FIELD_INSPECTION', 'dos-2026-1563', '1563/26', 'Zone Dhahaba, Kerker',
    'Relevé laser des murs mitoyens et prise de photos horodatées SHA-256.'
  ),
  (
    'cal-002', 'tenant-cabinet-taieb-jerbi-01',
    'Entretien Me Moncef Karoui — Réponse aux dires',
    'اجتماع مع الأستاذ المنصف القروي — مناقشة الملاحظات',
    to_char(now() + interval '6 days', 'YYYY-MM-DD'), '15:00',
    'CLIENT_MEETING', 'dos-2026-26506', '26506/25',
    'Cabinet d''Expertise Taieb Jerbi, La Chebba',
    'Revue des pièces complémentaires déposées suite au pré-rapport.'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.financial_entries (
  id, tenant_id, dossier_id, entry_type, description_ar, description_fr, amount_tnd, receipt_ref
)
VALUES
  (
    'fin-001', 'tenant-cabinet-taieb-jerbi-01', 'dos-2026-1563',
    'PROVISION_CABINET_PAID', 'قبض تسبقة الاختبار بالمكتب',
    'Provision encaissée au cabinet', 650.000, 'REC-2026-1563'
  ),
  (
    'fin-002', 'tenant-cabinet-taieb-jerbi-01', 'dos-2026-26506',
    'PROVISION_REGISTRY_PAID', 'تأمين تسبقة بكتابة المحكمة',
    'Provision consignée au greffe', 1200.000, 'QUITT-2026-26506'
  )
ON CONFLICT (id) DO NOTHING;
