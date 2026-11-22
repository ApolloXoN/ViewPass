import type { Lang } from './config'

// Everything the client reads on the pass, in English, Arabic and Russian.
// Arabic and Russian are phrased so they read correctly whatever the gender
// of the client or the agent, and without changing the form of names.

export type PassWords = {
  dir: 'ltr' | 'rtl'
  greeting: (client: string) => string
  dubaiTime: string
  today: string
  tomorrow: string
  starts: string // "Starts" + "in 2 hours"
  started: string // "Started" + "10 minutes ago"
  ended: string
  pleaseConfirm: (agent: string) => string
  // actions
  confirm: string
  askAnotherTime: string
  cantMakeIt: string
  runningLate: string
  arrived: string
  back: string
  whenSuitsYou: string
  whenSuitsYouExample: string
  sendRequest: string
  reasonOptional: string
  cancelViewing: string
  howLate: string
  // states
  confirmed: string
  seeYouThere: string
  rescheduleRequested: string
  requestSaved: string
  sendNow: (agent: string) => string
  cancelledByYou: string
  cancelledByAgent: (agent: string) => string
  changedYourMind: (agent: string) => string
  lateSaved: (minutes: string) => string
  arrivedSaved: string
  completed: string
  missed: string
  tellAgent: (agent: string) => string
  // details
  directions: string
  googleMaps: string
  waze: string
  meetAt: string
  parking: string
  access: string
  bring: string
  bringId: string
  noteFromAgent: (agent: string) => string
  yourAgent: string
  whatsapp: string
  call: string
  addToCalendar: string
  googleCalendar: string
  appleOutlook: string
  tourTitle: string
  thisOne: string
  seeListing: string
  // feedback
  feedbackTitle: string
  interested: string
  maybe: string
  notForMe: string
  commentOptional: string
  sendFeedback: string
  feedbackThanks: (agent: string) => string
  // misc
  sentWith: string
  linkInactiveTitle: string
  linkInactiveBody: string
  somethingWrong: string
  mapCredit: string
  viewing: string
  /** Second line of the WhatsApp link preview. */
  previewLine: string
}

const en: PassWords = {
  dir: 'ltr',
  greeting: (client) => `Hi ${client}, here are your viewing details.`,
  dubaiTime: 'Dubai time',
  today: 'Today',
  tomorrow: 'Tomorrow',
  starts: 'Starts',
  started: 'Started',
  ended: 'This viewing has ended',
  pleaseConfirm: (agent) => `Please confirm so ${agent} knows you're coming.`,
  confirm: "Confirm I'll be there",
  askAnotherTime: 'Ask for another time',
  cantMakeIt: "Can't make it",
  runningLate: 'Running late',
  arrived: "I've arrived",
  back: 'Back',
  whenSuitsYou: 'When suits you better?',
  whenSuitsYouExample: 'For example: tomorrow after 5 pm',
  sendRequest: 'Send request',
  reasonOptional: 'Reason (optional)',
  cancelViewing: 'Cancel viewing',
  howLate: 'How late will you be?',
  confirmed: 'Confirmed',
  seeYouThere: 'See you there.',
  rescheduleRequested: 'You asked for another time',
  requestSaved: 'Your request is saved.',
  sendNow: (agent) => `Send it to ${agent} on WhatsApp so it's seen right away.`,
  cancelledByYou: 'You cancelled this viewing',
  cancelledByAgent: (agent) => `${agent} cancelled this viewing`,
  changedYourMind: (agent) => `Changed your mind? Message ${agent}.`,
  lateSaved: (minutes) => `Noted: about ${minutes} late.`,
  arrivedSaved: "Noted: you've arrived.",
  completed: 'Viewing done',
  missed: 'Marked as missed',
  tellAgent: (agent) => `Tell ${agent} on WhatsApp`,
  directions: 'Directions',
  googleMaps: 'Google Maps',
  waze: 'Waze',
  meetAt: 'Meet at',
  parking: 'Parking',
  access: 'Access',
  bring: 'Bring',
  bringId: 'Your Emirates ID or passport. Building security may ask for it.',
  noteFromAgent: (agent) => `Note from ${agent}`,
  yourAgent: 'Your agent',
  whatsapp: 'WhatsApp',
  call: 'Call',
  addToCalendar: 'Add to calendar',
  googleCalendar: 'Google Calendar',
  appleOutlook: 'Apple or Outlook',
  tourTitle: 'Your viewings that day',
  thisOne: 'This one',
  seeListing: 'See the listing',
  feedbackTitle: 'How was the viewing?',
  interested: "I'm interested",
  maybe: 'Maybe',
  notForMe: 'Not for me',
  commentOptional: 'Anything to add? (optional)',
  sendFeedback: 'Send feedback',
  feedbackThanks: (agent) => `Thanks. ${agent} will see your feedback.`,
  sentWith: 'Sent with',
  linkInactiveTitle: "This link isn't active",
  linkInactiveBody: 'The viewing may have been removed. Ask your agent for a new link.',
  somethingWrong: "That didn't go through. Check your connection and try again.",
  mapCredit: '© OpenStreetMap contributors',
  viewing: 'Viewing',
  previewLine: 'Directions, parking and where to meet.',
}

const ar: PassWords = {
  dir: 'rtl',
  greeting: (client) => `مرحباً ${client}، هذه تفاصيل موعد المعاينة.`,
  dubaiTime: 'بتوقيت دبي',
  today: 'اليوم',
  tomorrow: 'غداً',
  starts: 'تبدأ',
  started: 'بدأت',
  ended: 'انتهت هذه المعاينة',
  pleaseConfirm: () => 'يرجى تأكيد حضورك.',
  confirm: 'تأكيد الحضور',
  askAnotherTime: 'طلب موعد آخر',
  cantMakeIt: 'لا أستطيع الحضور',
  runningLate: 'سأتأخر',
  arrived: 'وصلت',
  back: 'رجوع',
  whenSuitsYou: 'ما الوقت المناسب لك؟',
  whenSuitsYouExample: 'مثلاً: غداً بعد الخامسة مساءً',
  sendRequest: 'إرسال الطلب',
  reasonOptional: 'السبب (اختياري)',
  cancelViewing: 'إلغاء المعاينة',
  howLate: 'كم مدة التأخير؟',
  confirmed: 'تم التأكيد',
  seeYouThere: 'نراك هناك.',
  rescheduleRequested: 'تم طلب موعد آخر',
  requestSaved: 'تم حفظ طلبك.',
  sendNow: (agent) => `يُفضّل إرسالها إلى ${agent} عبر واتساب للاطلاع عليها فوراً.`,
  cancelledByYou: 'لقد ألغيت هذه المعاينة',
  cancelledByAgent: (agent) => `تم إلغاء هذه المعاينة من قِبل ${agent}`,
  changedYourMind: (agent) => `يمكنك مراسلة ${agent} في أي وقت.`,
  lateSaved: (minutes) => `تم تسجيل تأخرك نحو ${minutes}.`,
  arrivedSaved: 'تم تسجيل وصولك.',
  completed: 'تمت المعاينة',
  missed: 'سُجّلت كمعاينة فائتة',
  tellAgent: (agent) => `إبلاغ ${agent} عبر واتساب`,
  directions: 'الاتجاهات',
  googleMaps: 'خرائط Google',
  waze: 'Waze',
  meetAt: 'نقطة اللقاء',
  parking: 'المواقف',
  access: 'الدخول',
  bring: 'للإحضار',
  bringId: 'يرجى إحضار الهوية الإماراتية أو جواز السفر، فقد يطلبها أمن المبنى.',
  noteFromAgent: (agent) => `ملاحظة من ${agent}`,
  yourAgent: 'الوسيط العقاري',
  whatsapp: 'واتساب',
  call: 'اتصال',
  addToCalendar: 'إضافة إلى التقويم',
  googleCalendar: 'تقويم Google',
  appleOutlook: 'Apple أو Outlook',
  tourTitle: 'معايناتك في هذا اليوم',
  thisOne: 'هذه المعاينة',
  seeListing: 'عرض الإعلان',
  feedbackTitle: 'كيف كانت المعاينة؟',
  interested: 'أعجبني العقار',
  maybe: 'ربما',
  notForMe: 'لا يناسبني',
  commentOptional: 'ملاحظات إضافية (اختياري)',
  sendFeedback: 'إرسال الرأي',
  feedbackThanks: (agent) => `شكراً. سيصل رأيك إلى ${agent}.`,
  sentWith: 'أُرسل عبر',
  linkInactiveTitle: 'هذا الرابط غير فعّال',
  linkInactiveBody: 'ربما حُذفت المعاينة. يرجى طلب رابط جديد من الوسيط العقاري.',
  somethingWrong: 'تعذّر إتمام العملية. يرجى التحقق من الاتصال والمحاولة مرة أخرى.',
  mapCredit: '© مساهمو OpenStreetMap',
  viewing: 'معاينة',
  previewLine: 'الاتجاهات والمواقف ونقطة اللقاء.',
}

const ru: PassWords = {
  dir: 'ltr',
  greeting: (client) => `Здравствуйте, ${client}! Детали вашего просмотра.`,
  dubaiTime: 'по времени Дубая',
  today: 'Сегодня',
  tomorrow: 'Завтра',
  starts: 'Начало',
  started: 'Начался',
  ended: 'Просмотр завершён',
  pleaseConfirm: () => 'Пожалуйста, подтвердите, что придёте.',
  confirm: 'Подтвердить, что приду',
  askAnotherTime: 'Попросить другое время',
  cantMakeIt: 'Не смогу прийти',
  runningLate: 'Опаздываю',
  arrived: 'Я на месте',
  back: 'Назад',
  whenSuitsYou: 'Когда вам удобнее?',
  whenSuitsYouExample: 'Например: завтра после 17:00',
  sendRequest: 'Отправить запрос',
  reasonOptional: 'Причина (необязательно)',
  cancelViewing: 'Отменить просмотр',
  howLate: 'На сколько вы опаздываете?',
  confirmed: 'Подтверждено',
  seeYouThere: 'До встречи!',
  rescheduleRequested: 'Вы попросили другое время',
  requestSaved: 'Запрос сохранён.',
  sendNow: () => 'Отправьте это агенту в WhatsApp, так он увидит сразу.',
  cancelledByYou: 'Вы отменили этот просмотр',
  cancelledByAgent: () => 'Агент отменил этот просмотр',
  changedYourMind: () => 'Передумали? Напишите агенту.',
  lateSaved: (minutes) => `Отмечено: опоздание примерно на ${minutes}.`,
  arrivedSaved: 'Отмечено: вы на месте.',
  completed: 'Просмотр состоялся',
  missed: 'Отмечен как пропущенный',
  tellAgent: () => 'Написать агенту в WhatsApp',
  directions: 'Маршрут',
  googleMaps: 'Google Карты',
  waze: 'Waze',
  meetAt: 'Место встречи',
  parking: 'Парковка',
  access: 'Вход',
  bring: 'С собой',
  bringId: 'Emirates ID или паспорт: охрана здания может их попросить.',
  noteFromAgent: () => 'Сообщение от агента',
  yourAgent: 'Ваш агент',
  whatsapp: 'WhatsApp',
  call: 'Позвонить',
  addToCalendar: 'Добавить в календарь',
  googleCalendar: 'Google Календарь',
  appleOutlook: 'Apple или Outlook',
  tourTitle: 'Ваши просмотры в этот день',
  thisOne: 'Этот просмотр',
  seeListing: 'Открыть объявление',
  feedbackTitle: 'Как прошёл просмотр?',
  interested: 'Мне интересно',
  maybe: 'Возможно',
  notForMe: 'Не подходит',
  commentOptional: 'Комментарий (необязательно)',
  sendFeedback: 'Отправить отзыв',
  feedbackThanks: () => 'Спасибо! Агент увидит ваш отзыв.',
  sentWith: 'Отправлено через',
  linkInactiveTitle: 'Ссылка неактивна',
  linkInactiveBody: 'Возможно, просмотр был удалён. Попросите у агента новую ссылку.',
  somethingWrong: 'Не получилось. Проверьте соединение и попробуйте ещё раз.',
  mapCredit: '© участники OpenStreetMap',
  viewing: 'Просмотр',
  previewLine: 'Маршрут, парковка и место встречи.',
}

const WORDS: Record<Lang, PassWords> = { en, ar, ru }

export function passWords(lang: Lang): PassWords {
  return WORDS[lang]
}
