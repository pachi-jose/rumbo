// Etiquetas pensadas para la vida cotidiana. Los ids son estables: el motor de patrones depende de ellos.
export const ENERGIZERS = [
  { id: 'trabajo-foco', label: 'Trabajo con foco', icon: '🎯' },
  { id: 'ejercicio', label: 'Moverme / ejercicio', icon: '🏃' },
  { id: 'gente', label: 'Tiempo con gente querida', icon: '🫶' },
  { id: 'descanso', label: 'Descansar un rato', icon: '🛋️' },
  { id: 'aprender', label: 'Aprender algo', icon: '📖' },
  { id: 'ayudar', label: 'Ayudar a alguien', icon: '🤝' },
  { id: 'terminar', label: 'Terminar algo pendiente', icon: '✅' },
  { id: 'aire-libre', label: 'Aire libre', icon: '🌤️' },
  { id: 'comer-bien', label: 'Comer bien', icon: '🥗' },
  { id: 'crear', label: 'Crear / hacer algo mío', icon: '✏️' },
];

export const DRIFTS = [
  { id: 'celular', label: 'Celular y redes', icon: '📱', tip: 'Deja el celular fuera de la mesa durante tu primera tarea importante.' },
  { id: 'postergar', label: 'Postergar lo importante', icon: '⏳', tip: 'Empieza solo 10 minutos con lo que estás evitando, antes que nada más.' },
  { id: 'interrupciones', label: 'Interrupciones', icon: '🔔', tip: 'Reserva un bloque de 45 minutos sin mensajes ni avisos.' },
  { id: 'dormir-poco', label: 'Dormí poco o mal', icon: '😴', tip: 'Fija una hora de apagar pantallas esta noche, 30 minutos antes de dormir.' },
  { id: 'enojo', label: 'Enojo o discusión', icon: '😤', tip: 'Antes de responder algo que te molesta, espera 10 respiraciones.' },
  { id: 'comida', label: 'Comida o antojos', icon: '🍪', tip: 'Deja preparada hoy la comida de mañana para decidir menos con hambre.' },
  { id: 'desorden', label: 'Desorden o sin plan', icon: '🌀', tip: 'Antes de dormir, anota las 3 cosas que harás primero mañana.' },
  { id: 'preocupacion', label: 'Preocupación', icon: '💭', tip: 'Escribe lo que te preocupa y define el siguiente paso mínimo, o suéltalo hasta mañana.' },
  { id: 'cansancio', label: 'Cansancio o pereza', icon: '🪫', tip: 'Haz una versión mini de lo que toca: 5 minutos valen.' },
  { id: 'multitarea', label: 'Hacer mil cosas a la vez', icon: '🌪️', tip: 'Elige una sola tarea y ciérrala antes de abrir otra.' },
];

// positive: true si es una reacción sana ante lo difícil
export const REACTIONS = [
  { id: 'calma', label: 'Mantuve la calma', icon: '🧘', positive: true },
  { id: 'enfrente', label: 'Lo enfrenté', icon: '💪', positive: true },
  { id: 'pedi-ayuda', label: 'Pedí ayuda', icon: '🙋', positive: true },
  { id: 'evite', label: 'Lo evité', icon: '🙈', positive: false },
  { id: 'poster', label: 'Lo dejé para después', icon: '📦', positive: false },
  { id: 'enoje', label: 'Reaccioné con enojo', icon: '🔥', positive: false },
  { id: 'nada-dificil', label: 'Hoy no hubo nada difícil', icon: '☀️', positive: null },
];

export const ENERGY = [
  { v: 1, icon: '😩', label: 'Muy baja' },
  { v: 2, icon: '😕', label: 'Baja' },
  { v: 3, icon: '😐', label: 'Normal' },
  { v: 4, icon: '🙂', label: 'Buena' },
  { v: 5, icon: '🤩', label: 'Excelente' },
];

export const KEPT = [
  { id: 'si', label: 'Sí, lo cumplí', icon: '✅' },
  { id: 'parcial', label: 'En parte', icon: '🌗' },
  { id: 'no', label: 'No pude', icon: '❌' },
];

const all = [...ENERGIZERS, ...DRIFTS, ...REACTIONS];
export const labelOf = (id) => (all.find((t) => t.id === id) || { label: id }).label;
export const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
