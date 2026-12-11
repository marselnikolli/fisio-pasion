/* Services, team and opening hours. Prices are in ALL (lek), taken from the Easybook listing. */
window.FISIO_DATA = {
  services: [
    { id: 'physio',  min: 60, price: 4000, top: true,
      name: { sq: 'Seancë fizioterapie', en: 'Physiotherapy session' },
      desc: { sq: 'Vlerësim dhe trajtim individual për dhimbje, lëvizshmëri dhe rikuperim.',
              en: 'Individual assessment and treatment for pain, mobility and recovery.' } },
    { id: 'consult', min: 20, price: 2000, top: true,
      name: { sq: 'Konsultë', en: 'Consultation' },
      desc: { sq: 'Një takim i shkurtër për të kuptuar problemin dhe për të vendosur planin e trajtimit.',
              en: 'A short visit to understand the problem and decide on a treatment plan.' } },
    { id: 'cranio',  min: 60, price: 4000, top: true,
      name: { sq: 'Cranio Sacral Therapy', en: 'Cranio Sacral Therapy' },
      desc: { sq: 'Teknikë manuale e butë, e njohur edhe si çlirim somato-emocional, për çlodhje të thellë.',
              en: 'Gentle hands-on technique, also known as somato-emotional release, for deep relaxation.' } },
    { id: 'abc',     min: 60, price: 4000,
      name: { sq: 'ABC (Advanced Biostructural Correction)', en: 'ABC (Advanced Biostructural Correction)' },
      desc: { sq: 'Qasje manuale që synon strukturën dhe qëndrimin e trupit.',
              en: 'A hands-on approach aimed at body structure and posture.' } },
    { id: 'sfl',     min: 60, price: 5000,
      name: { sq: 'SFL (Sculptural Face Lifting)', en: 'SFL (Sculptural Face Lifting)' },
      desc: { sq: 'Masazh i fytyrës për ton, shkëlqim dhe relaksim.',
              en: 'Facial massage for tone, glow and relaxation.' } },
    { id: 'online',  min: 30, price: 0,
      name: { sq: 'Konsultë online', en: 'Online consultation' },
      desc: { sq: 'Flit me ne nga shtëpia dhe merr orientimin e parë, pa pagesë.',
              en: 'Talk to us from home and get first guidance, free of charge.' } }
  ],

  // Names as they appear on the Instagram profile and Easybook. Specialties are not public yet.
  team: ['Lori Zylaj', 'Rexhina Mingaj', 'Amarildo Saraci', 'Eda Dafku', 'Elisa Gjinarari'],

  // Instagram handles, from the clinic's Instagram bio.
  teamIg: { 'Lori Zylaj': 'lori.zylaj', 'Rexhina Mingaj': 'rexhina_mingaj', 'Amarildo Saraci': 'amarildo_saracii', 'Eda Dafku': 'eda.dafku', 'Elisa Gjinarari': 'elisa.gj_' },

  // Minutes from midnight, Europe/Tirane. Keys are JS weekdays (0 = Sunday).
  hours: { 0: null, 1: [540, 1200], 2: [540, 1200], 3: [540, 1200], 4: [540, 1200], 5: [540, 1200], 6: [540, 780] },

  // Appointment start times are offered on this grid (minutes).
  slotStep: 30
};
