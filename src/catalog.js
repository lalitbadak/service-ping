const groups = [
  ['air', 'Cooling & air', [
    ['Air Conditioner', 'AC', 'split AC', 'window AC', 'air conditioning', 'air con'],
    ['Portable Air Conditioner', 'portable AC'],
    'Air Cooler', 'Ceiling Fan', 'Pedestal Fan', 'Table Fan', 'Tower Fan',
    'Wall Fan', 'Exhaust Fan', 'Air Purifier', 'Humidifier', 'Dehumidifier',
  ]],
  ['kitchen', 'Kitchen', [
    ['Refrigerator', 'fridge'],
    ['Deep Freezer', 'chest freezer'],
    ['Kitchen Chimney', 'range hood', 'cooker hood', 'exhaust hood'],
    ['Microwave', 'microwave oven'],
    ['OTG Oven', 'oven toaster grill', 'OTG'],
    'Built-in Oven', 'Air Fryer', 'Induction Cooktop', 'Electric Cooktop',
    ['Gas Stove', 'gas hob'],
    'Dishwasher', 'Electric Kettle', 'Rice Cooker', 'Electric Pressure Cooker',
    'Slow Cooker', 'Multi-cooker', 'Electric Steamer', 'Idli Maker', 'Egg Boiler',
    ['Mixer Grinder', 'mixie', 'mixer-grinder'],
    'Wet Grinder', 'Food Processor', 'Stand Mixer', 'Hand Mixer', 'Hand Blender',
    'Countertop Blender', 'Juicer', 'Coffee Machine', 'Coffee Grinder',
    'Milk Frother', 'Pop-up Toaster', 'Sandwich Maker', 'Waffle Maker',
    'Electric Grill', 'Bread Maker', 'Electric Tandoor', 'Roti Maker',
    'Yogurt Maker', 'Ice Cream Maker', 'Ice Maker', 'Food Dehydrator', 'Mini Fridge',
    'Wine Cooler', 'Vacuum Sealer', 'Kitchen Scale',
  ]],
  ['water', 'Water', [
    ['Water Purifier', 'RO', 'RO purifier', 'reverse osmosis', 'UV purifier', 'UF purifier'],
    'Water Dispenser', 'Water Softener', 'Whole-house Water Filter',
    ['Water Pump', 'booster pump', 'borewell pump'],
    'Water Tank Controller', 'Water Leak Detector',
  ]],
  ['laundry', 'Laundry & cleaning', [
    ['Washing Machine', 'washer', 'front load washer', 'top load washer'],
    ['Washer Dryer', 'washer-dryer'],
    ['Clothes Dryer', 'tumble dryer'],
    ['Iron', 'steam iron', 'dry iron'],
    'Garment Steamer', 'Lint Remover', 'Vacuum Cleaner', 'Robot Vacuum',
    'Steam Mop', 'Electric Mop', 'Carpet Cleaner', 'Pressure Washer',
    'Window Cleaning Robot', 'Ultrasonic Cleaner',
  ]],
  ['heating', 'Bath & heating', [
    ['Geyser', 'water heater', 'instant geyser', 'storage geyser'],
    'Solar Water Heater', 'Gas Water Heater', 'Immersion Rod', 'Room Heater',
    'Oil-filled Radiator', 'Electric Fireplace', 'Electric Blanket',
    'Heated Towel Rail', 'Electric Bidet',
  ]],
  ['power', 'Power & backup', [
    ['Inverter', 'home inverter', 'power inverter'],
    ['Inverter Battery', 'tubular battery'],
    ['UPS', 'uninterruptible power supply'],
    ['Voltage Stabilizer', 'AVR'],
    'Portable Power Station', 'Generator', 'Solar Inverter', 'Solar Battery',
    'Solar Charge Controller', 'EV Charger', 'Surge Protector', 'Smart Plug',
    'Emergency Light', 'Rechargeable Torch',
  ]],
  ['entertainment', 'TV & audio', [
    ['Television', 'TV', 'smart TV'],
    'Projector', 'Soundbar', 'Home Theatre System', 'Speaker', 'Bluetooth Speaker',
    'AV Receiver', 'Set-top Box', 'Streaming Stick', 'Game Console',
    'DVD or Blu-ray Player', 'Turntable', 'Radio', 'Headphones', 'Karaoke Machine',
  ]],
  ['computing', 'Computing & networking', [
    'Laptop', 'Desktop Computer', 'Monitor', 'Tablet', 'Printer',
    'Document Scanner', 'Wi-Fi Router', 'Wi-Fi Extender', 'Modem',
    'Network Switch', 'NAS', 'External Hard Drive', 'Computer Webcam',
  ]],
  ['security', 'Smart home & security', [
    ['Security Camera', 'CCTV', 'IP camera'],
    'Video Doorbell', 'Digital Door Lock', 'Intercom', 'Smart Hub',
    'Smart Speaker', 'Smoke Alarm', 'Gas Leak Detector', 'Motion Sensor',
    'Smart Thermostat', 'Smart Lighting', 'Motorized Blinds',
    'Automatic Gate Opener', 'Garage Door Opener', 'Baby Monitor',
  ]],
  ['care', 'Personal care', [
    'Hair Dryer', 'Hair Straightener', 'Curling Iron', 'Electric Trimmer',
    'Electric Shaver', 'Electric Toothbrush', 'Water Flosser', 'Bathroom Scale',
    'Foot Spa', 'Massage Gun', 'Massage Chair', 'Facial Steamer',
  ]],
  ['garden', 'Outdoor & tools', [
    'Lawn Mower', 'Grass Trimmer', 'Hedge Trimmer', 'Leaf Blower',
    'Electric Drill', 'Electric Screwdriver', 'Electric Saw', 'Air Compressor',
    'Pool Pump', 'Automatic Irrigation Controller', 'Mosquito Zapper',
    'Aquarium Filter', 'Aquarium Air Pump', 'Automatic Pet Feeder', 'Pet Water Fountain',
  ]],
  ['fitness', 'Fitness & hobby', [
    'Treadmill', 'Exercise Bike', 'Elliptical Trainer', 'Rowing Machine',
    'Sewing Machine', 'Digital Piano', 'Guitar Amplifier', '3D Printer',
  ]],
]

export const categories = groups.map(([id, name]) => ({ id, name }))
export const otherType = { id: 'other', category: 'other', name: 'Other', aliases: [] }

export const applianceTypes = groups.flatMap(([category, , entries]) =>
  entries.map(entry => {
    const [name, ...aliases] = Array.isArray(entry) ? entry : [entry]
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
    return { id, category, name, aliases }
  }),
)

const typesById = new Map(applianceTypes.map(type => [type.id, type]))
const categoriesById = new Map(categories.map(category => [category.id, category.name]))

export const popularTypes = [
  'air-conditioner', 'refrigerator', 'washing-machine', 'water-purifier',
  'geyser', 'kitchen-chimney', 'microwave', 'television',
  'inverter-battery', 'air-cooler', 'mixer-grinder', 'vacuum-cleaner',
].map(id => typesById.get(id))

export function applianceType(id) {
  return typesById.get(id) ?? otherType
}

export function categoryName(id) {
  return categoriesById.get(id) ?? 'Other'
}

function normalize(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export function matchesAppliance(type, query) {
  const terms = normalize([type.name, ...type.aliases, categoryName(type.category)].join(' '))
  return normalize(query).split(' ').every(word => terms.includes(word))
}

export function identifyAppliance(text, { exact = false } = {}) {
  const normalized = normalize(text)
  let match = null
  let bestLength = 0
  for (const type of applianceTypes) {
    for (const label of [type.name, ...type.aliases]) {
      const term = normalize(label)
      const isMatch = normalized === term
        || (!exact && term.length >= 5 && (' ' + normalized + ' ').includes(' ' + term + ' '))
      if (isMatch && term.length > bestLength) {
        match = type
        bestLength = term.length
      }
    }
  }
  return match
}

export const rooms = [
  'Kitchen', 'Living room', 'Bedroom', 'Bathroom', 'Utility room',
  'Study', 'Garage', 'Balcony', 'Outdoors', 'Other',
]
