// Datos de demostración que se cargan en el primer arranque (SEED_DEMO=false lo desactiva).
// Las fechas son relativas al día de arranque para que la demo siempre tenga
// recordatorios vencidos y próximos, tratamientos activos y vacunas al día.
// Every text exists in Spanish and English: seedDemo keeps the language it is asked for.

function day(offset) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const ago = n => day(-n)
const inDays = n => day(n)

class Text { constructor(es, en) { this.es = es; this.en = en } }
const t = (es, en) => new Text(es, en)

// Replaces every Text in a nested structure with its version in `lang`
function inLang(value, lang) {
  if (value instanceof Text) return value[lang]
  if (Array.isArray(value)) return value.map(v => inLang(v, lang))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, inLang(v, lang)]))
  return value
}

const ANA = t('Ana Rodríguez', 'Anna Reed')
const CARLOS = t('Carlos Méndez', 'Mark Bennett')
const LAURA = t('Laura Gómez', 'Laura Gray')
const MARTIN = t('Martín Ruiz', 'Martin Ross')
const SAN_FRANCISCO = t('Clínica Veterinaria San Francisco', 'San Francisco Veterinary Clinic')
const GATO_FELIZ = t('Hospital Felino Gato Feliz', 'Happy Cat Feline Hospital')
const EXOTICS = t('Exóticos VetCare', 'VetCare Exotics')
const VETLAB = t('VetLab Diagnóstico', 'VetLab Diagnostics')
const ALT = t('ALT (Alanina aminotransferasa)', 'ALT (Alanine aminotransferase)')
const AST = t('AST (Aspartato aminotransferasa)', 'AST (Aspartate aminotransferase)')
const GLUCOSE = t('Glucosa', 'Glucose')
const CREATININE = t('Creatinina', 'Creatinine')
const DHPPIL = t('Séxtuple (DHPPi+L)', 'DHPPi+L (6-in-1)')
const RABIES = t('Rabia', 'Rabies')
const ONCE_A_DAY = t('Una vez al día', 'Once a day')
const MILBEMAX = t('Milbemax cachorros', 'Milbemax Puppy')

const PETS = [
  {
    // Perro adulto: historial largo, exámenes con un parámetro repetido (gráfica de ALT),
    // próxima visita cercana y una vacuna vencida
    pet: {
      name: 'Milo', species: 'dog', breed: 'Golden Retriever', birth_date: ago(7 * 365 + 130), gender: 'male',
      notes: t(
        'Le encanta perseguir pelotas y nadar en el río. Alérgico al pollo — evitar cualquier alimento que lo contenga. Muy sociable con niños y otros perros.',
        'Loves chasing balls and swimming in the river. Allergic to chicken — avoid any food that contains it. Very friendly with children and other dogs.'),
    },
    checkups: [
      {
        vet_name: ANA, clinic_name: SAN_FRANCISCO, checkup_date: ago(420),
        reason: t('Vómitos repetidos y letargo desde hace 24 horas', 'Repeated vomiting and lethargy for the last 24 hours'), cost: 55,
        diagnosis: t('Gastroenteritis aguda. Posible ingesta de algo en mal estado.', 'Acute gastroenteritis. Probably ate something spoiled.'),
        observations: t(
          'Dieta blanda por 5 días. Abundante agua. Volver si los síntomas persisten más de 48 horas.',
          'Bland diet for 5 days. Plenty of water. Come back if symptoms last more than 48 hours.'),
        next_visit_date: ago(405),
        medications: [
          [t('Metronidazol', 'Metronidazole'), '250mg', t('Cada 12 horas', 'Every 12 hours'), 7, t('Administrar con comida', 'Give with food')],
          [t('Probiótico Fortiflora', 'FortiFlora probiotic'), null, ONCE_A_DAY, 14, t('Espolvorear sobre la comida', 'Sprinkle over the food')],
        ],
        exams: [{
          exam_type: t('Bioquímica sérica', 'Serum chemistry'), lab_name: VETLAB, cost: 48,
          notes: t('Leve elevación de enzimas hepáticas compatible con el cuadro gastrointestinal.', 'Mildly raised liver enzymes, consistent with the gastrointestinal episode.'),
          values: [
            [ALT, '98', 'U/L', '10–58', 1],
            [AST, '52', 'U/L', '15–48', 1],
            [GLUCOSE, '89', 'mg/dL', '70–110', 0],
            [CREATININE, '1.1', 'mg/dL', '0.5–1.5', 0],
          ],
        }],
      },
      {
        vet_name: CARLOS, clinic_name: SAN_FRANCISCO, checkup_date: ago(190),
        reason: t('Control anual, vacunación y desparasitación', 'Annual check-up, vaccines and deworming'), cost: 40,
        diagnosis: t(
          'Estado general bueno. Sobrepeso leve (ideal: 26 kg). Sarro dental inicial.',
          'Good general condition. Slightly overweight (ideal: 26 kg). Early tartar build-up.'),
        observations: t(
          'Reducir porciones un 15% y aumentar el ejercicio diario. Programar limpieza dental.',
          'Cut portions by 15% and increase daily exercise. Book a dental cleaning.'),
        next_visit_date: inDays(12),
        medications: [
          ['Bravecto', '1000mg', t('Dosis única', 'Single dose'), null, t('Antiparasitario externo — 3 meses', 'Flea and tick protection — 3 months')],
          [t('Omega 3 Canino', 'Canine Omega-3'), '1000mg', ONCE_A_DAY, 90, t('Para pelaje y articulaciones', 'For coat and joints')],
        ],
        exams: [{
          exam_type: t('Bioquímica de control', 'Follow-up chemistry'), lab_name: VETLAB, cost: 42,
          notes: t('Enzimas hepáticas normalizadas.', 'Liver enzymes back to normal.'),
          values: [
            [ALT, '61', 'U/L', '10–58', 1],
            [AST, '40', 'U/L', '15–48', 0],
            [GLUCOSE, '92', 'mg/dL', '70–110', 0],
            [CREATININE, '1.0', 'mg/dL', '0.5–1.5', 0],
          ],
        }, {
          exam_type: t('Hemograma completo', 'Complete blood count'), lab_name: VETLAB, cost: 35,
          notes: t('Resultados dentro de parámetros normales en general.', 'Results within normal ranges overall.'),
          values: [
            [t('Hemoglobina', 'Hemoglobin'), '15.1', 'g/dL', '12.0–18.0', 0],
            [t('Hematocrito', 'Hematocrit'), '46', '%', '37–55', 0],
            [t('Leucocitos', 'White blood cells'), '13.2', 'x10³/µL', '6.0–17.0', 0],
            [t('Neutrófilos', 'Neutrophils'), '78', '%', '60–77', 1],
            [t('Plaquetas', 'Platelets'), '312', 'x10³/µL', '200–500', 0],
          ],
        }],
      },
    ],
    vaccines: [
      [DHPPIL, ago(190), inDays(175), CARLOS, 'NBV-2291', 32],
      [RABIES, ago(190), inDays(540), CARLOS, 'RAB-8812', 20],
      ['Bordetella', ago(380), ago(15), ANA, null, 25],
    ],
    conditions: [['allergy', t('Pollo', 'Chicken'), ago(900), t(
      'Prurito y otitis. Evitar cualquier alimento o snack que lo contenga.',
      'Itching and ear infections. Avoid any food or treat that contains it.')]],
    parasites: [
      ['external', 'Bravecto', ago(80), inDays(10), 38, t('Comprimido masticable — 3 meses', 'Chewable tablet — 3 months')],
      ['internal', 'Drontal Plus', ago(100), ago(10), 12, null],
    ],
    weights: [
      [ago(720), 27.2, null],
      [ago(420), 26.8, t('Bajó por la gastroenteritis', 'Lost weight with the gastroenteritis')],
      [ago(190), 29.1, t('Sobrepeso leve — reducir porciones', 'Slightly overweight — cut portions')],
      [ago(60), 28.3, null],
      [ago(5), 27.6, null],
    ],
  },
  {
    // Gata: tratamiento en curso tras una consulta reciente, vacuna por vencer
    pet: {
      name: 'Luna', species: 'cat', breed: t('Siamesa', 'Siamese'), birth_date: ago(3 * 365 + 40), gender: 'female',
      notes: t(
        'Indoor. Muy vocal por las mañanas. Le estresan los viajes en transportín: usar feromonas antes de ir al veterinario.',
        'Indoor cat. Very vocal in the mornings. Carrier trips stress her: use pheromones before going to the vet.'),
    },
    checkups: [
      {
        vet_name: LAURA, clinic_name: GATO_FELIZ, checkup_date: ago(6),
        reason: t('Estornudos y secreción ocular', 'Sneezing and eye discharge'), cost: 38,
        diagnosis: t('Rinotraqueítis leve (herpesvirus felino).', 'Mild rhinotracheitis (feline herpesvirus).'),
        observations: t(
          'Limpiar los ojos con suero dos veces al día. Mantener hidratada; ofrecer comida húmeda tibia.',
          'Clean her eyes with saline twice a day. Keep her hydrated; offer warm wet food.'),
        next_visit_date: inDays(8),
        medications: [
          [t('Doxiciclina', 'Doxycycline'), '50mg', t('Cada 24 horas', 'Every 24 hours'), 14, t('Dar con un poco de comida húmeda', 'Give with a little wet food')],
          [t('L-Lisina', 'L-Lysine'), '250mg', t('Dos veces al día', 'Twice a day'), 30, t('En gel', 'Gel')],
        ],
        exams: [],
      },
    ],
    vaccines: [
      [t('Triple felina', 'FVRCP'), ago(345), inDays(20), LAURA, 'TF-5530', 28],
      [RABIES, ago(345), inDays(385), LAURA, 'RAB-7741', 20],
    ],
    conditions: [['chronic', t('Herpesvirus felino', 'Feline herpesvirus'), ago(6), t(
      'Brotes con el estrés: estornudos y conjuntivitis.',
      'Flare-ups with stress: sneezing and conjunctivitis.')]],
    parasites: [['combined', 'Revolution Plus', ago(25), inDays(5), 18, t('Pipeta mensual', 'Monthly spot-on')]],
    // Dosis administradas desde que empezó el tratamiento (índice del medicamento, veces por día)
    doses: [[0, ['08:00']], [1, ['08:00', '20:00']]],
    weights: [[ago(345), 3.9, null], [ago(160), 4.1, null], [ago(6), 4.0, null]],
  },
  {
    // Conejo: otra especie, revisión dental y vacuna próxima
    pet: {
      name: 'Copito', species: 'rabbit', breed: t('Belier enano', 'Mini Lop'), birth_date: ago(2 * 365 + 75), gender: 'male',
      notes: t(
        'Heno ilimitado y verdura fresca a diario. Vigilar el crecimiento de los dientes.',
        'Unlimited hay and fresh greens every day. Keep an eye on tooth growth.'),
    },
    checkups: [
      {
        vet_name: MARTIN, clinic_name: EXOTICS, checkup_date: ago(55),
        reason: t('Revisión dental', 'Dental check'), cost: 70,
        diagnosis: t(
          'Ligero sobrecrecimiento de molares. Limado sin complicaciones.',
          'Slight molar overgrowth. Teeth filed without complications.'),
        observations: t('Aumentar la proporción de heno. Revisar en 4 meses.', 'Increase the share of hay. Check again in 4 months.'),
        next_visit_date: inDays(65),
        medications: [['Meloxicam', '0.5mg', ONCE_A_DAY, 3, t('Analgésico post-limado', 'Pain relief after filing')]],
        exams: [],
      },
    ],
    vaccines: [
      [t('Mixomatosis', 'Myxomatosis'), ago(170), inDays(10), MARTIN, 'MX-1180', 22],
      [t('Enfermedad hemorrágica vírica (RHD)', 'Rabbit haemorrhagic disease (RHD)'), ago(170), inDays(195), MARTIN, 'RHD-2207', 24],
    ],
    parasites: [['internal', 'Panacur', ago(55), inDays(125), 9, null]],
    weights: [[ago(400), 1.6, null], [ago(170), 1.8, null], [ago(55), 1.75, null]],
  },
  {
    // Cachorro: curva de crecimiento, plan de vacunas y un probiótico en curso
    pet: {
      name: 'Rocky', species: 'dog', breed: t('Bulldog francés', 'French Bulldog'), birth_date: ago(300), gender: 'male',
      notes: t(
        'Cachorro muy juguetón. Evitar ejercicio intenso con calor (raza braquicéfala).',
        'Very playful puppy. Avoid hard exercise in the heat (brachycephalic breed).'),
    },
    checkups: [
      {
        vet_name: CARLOS, clinic_name: SAN_FRANCISCO, checkup_date: ago(120),
        reason: t('Primera consulta y plan de vacunación', 'First visit and vaccination plan'), cost: 30,
        diagnosis: t('Cachorro sano.', 'Healthy puppy.'),
        observations: t(
          'Iniciar plan de vacunas. Desparasitar cada mes hasta los 6 meses.',
          'Start the vaccination plan. Deworm every month until 6 months old.'),
        next_visit_date: ago(90),
        medications: [[MILBEMAX, null, t('Dosis única mensual', 'Single monthly dose'), null, t('Antiparasitario interno', 'Dewormer')]],
        exams: [],
      },
      {
        vet_name: CARLOS, clinic_name: SAN_FRANCISCO, checkup_date: ago(18),
        reason: t('Heces blandas tras cambio de alimento', 'Soft stools after a change of food'), cost: 30,
        diagnosis: t('Disbiosis leve por transición de dieta.', 'Mild dysbiosis from the diet change.'),
        observations: t(
          'Hacer la transición de alimento en 7–10 días. Refuerzo de vacuna en 2 semanas.',
          'Switch food gradually over 7–10 days. Vaccine booster in 2 weeks.'),
        next_visit_date: inDays(3),
        medications: [[t('Probiótico canino', 'Canine probiotic'), null, ONCE_A_DAY, 30, t('Mezclar con la comida', 'Mix with the food')]],
        exams: [],
      },
    ],
    vaccines: [
      ['Parvovirus', ago(110), null, CARLOS, 'PV-3301', 26],
      [DHPPIL, ago(80), inDays(4), CARLOS, 'NBV-3390', 32],
    ],
    conditions: [['allergy', t('Picadura de pulga (DAPP)', 'Flea bite allergy (FAD)'), ago(150), null]],
    parasites: [
      ['internal', MILBEMAX, ago(28), inDays(2), 10, t('Mensual hasta los 6 meses', 'Monthly until 6 months old')],
      ['external', 'NexGard', ago(28), inDays(2), 21, null],
    ],
    weights: [
      [ago(120), 4.2, t('Primera consulta', 'First visit')],
      [ago(90), 5.6, null], [ago(60), 7.1, null], [ago(30), 8.4, null], [ago(2), 9.3, null],
    ],
  },
]

// Directorio de veterinarios del usuario de la demo
const SF_PHONE = t('+57 601 555 0101', '+1 415 555 0101')
const SF_ADDRESS = t('Cra. 15 #93-40', '1520 Mission St')
const VETS = [
  [ANA, SAN_FRANCISCO, SF_PHONE, 'contacto@vetsanfrancisco.example', SF_ADDRESS],
  [CARLOS, SAN_FRANCISCO, SF_PHONE, null, SF_ADDRESS],
  [LAURA, GATO_FELIZ, t('+57 601 555 0177', '+1 415 555 0177'), t('citas@gatofeliz.example', 'appointments@happycat.example'), null],
  [MARTIN, EXOTICS, t('+57 300 555 0142', '+1 415 555 0142'), null, null],
]

// lang: 'es' or 'en'
function seedDemo(db, userId, lang = 'es') {
  const insertPet = db.prepare(`
    INSERT INTO pets (user_id, name, species, breed, birth_date, gender, weight_kg, notes)
    VALUES (@user_id, @name, @species, @breed, @birth_date, @gender, @weight_kg, @notes)
  `)
  const insertCheckup = db.prepare(`
    INSERT INTO checkups (pet_id, vet_name, clinic_name, checkup_date, reason, diagnosis, observations, next_visit_date, cost)
    VALUES (@pet_id, @vet_name, @clinic_name, @checkup_date, @reason, @diagnosis, @observations, @next_visit_date, @cost)
  `)
  const insertMed = db.prepare('INSERT INTO medications (checkup_id, name, concentration, frequency, duration_days, notes) VALUES (?, ?, ?, ?, ?, ?)')
  const insertExam = db.prepare('INSERT INTO exams (pet_id, checkup_id, exam_type, exam_date, lab_name, notes, cost) VALUES (?, ?, ?, ?, ?, ?, ?)')
  const insertValue = db.prepare('INSERT INTO exam_values (exam_id, parameter_name, value, unit, reference_range, is_abnormal) VALUES (?, ?, ?, ?, ?, ?)')
  const insertVaccine = db.prepare('INSERT INTO vaccines (pet_id, name, date_given, next_due_date, vet_name, batch_number, cost) VALUES (?, ?, ?, ?, ?, ?, ?)')
  const insertCondition = db.prepare('INSERT INTO pet_conditions (pet_id, kind, name, since, notes) VALUES (?, ?, ?, ?, ?)')
  const insertParasite = db.prepare('INSERT INTO parasite_treatments (pet_id, kind, product, date_given, next_due_date, cost, notes) VALUES (?, ?, ?, ?, ?, ?, ?)')
  const insertDose = db.prepare('INSERT INTO medication_doses (medication_id, given_on, given_time, given_by) VALUES (?, ?, ?, ?)')
  const insertVet = db.prepare('INSERT INTO vets (user_id, name, clinic, phone, email, address) VALUES (?, ?, ?, ?, ?, ?)')
  const insertWeight = db.prepare('INSERT INTO weight_logs (pet_id, measured_on, weight_kg, notes) VALUES (?, ?, ?, ?)')

  db.transaction(() => {
    for (const demo of inLang(PETS, lang)) {
      // pets.weight_kg = el registro de peso más reciente
      const latestWeight = demo.weights[demo.weights.length - 1][1]
      const petId = insertPet.run({ ...demo.pet, user_id: userId, weight_kg: latestWeight }).lastInsertRowid

      for (const { medications, exams, ...checkup } of demo.checkups) {
        const checkupId = insertCheckup.run({ cost: null, ...checkup, pet_id: petId }).lastInsertRowid
        const medIds = medications.map(med => insertMed.run(checkupId, ...med).lastInsertRowid)
        // Dosis de cada día desde la consulta hasta ayer, y la primera de hoy
        for (const [index, times] of demo.doses || []) {
          const start = Math.floor((Date.now() - new Date(checkup.checkup_date + 'T00:00:00')) / 86400000)
          for (let n = start; n >= 1; n--) for (const time of times) insertDose.run(medIds[index], ago(n), time, userId)
          insertDose.run(medIds[index], ago(0), times[0], userId)
        }
        for (const exam of exams) {
          const examId = insertExam.run(petId, checkupId, exam.exam_type, checkup.checkup_date, exam.lab_name, exam.notes, exam.cost ?? null).lastInsertRowid
          for (const v of exam.values) insertValue.run(examId, ...v)
        }
      }
      for (const v of demo.vaccines) insertVaccine.run(petId, ...v)
      for (const w of demo.weights) insertWeight.run(petId, ...w)
      for (const c of demo.conditions || []) insertCondition.run(petId, ...c)
      for (const p of demo.parasites || []) insertParasite.run(petId, ...p)
    }
    for (const v of inLang(VETS, lang)) insertVet.run(userId, ...v)
  })()
}

module.exports = { seedDemo, DEMO_PET_NAMES: PETS.map(p => p.pet.name) }
