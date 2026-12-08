/* Interpretation knowledge base – traditional significations, written plainly. Edit freely. */
window.KB = {
  planet: {
    Sun: 'soul, father, authority, confidence, government and recognition',
    Moon: 'mind, mother, emotions, comfort, the public and daily moods',
    Mars: 'energy, courage, siblings, property, competition and anger',
    Mercury: 'intellect, speech, trade, writing, learning and adaptability',
    Jupiter: 'wisdom, teachers, children, wealth, faith and good fortune',
    Venus: 'love, marriage, beauty, art, comforts and vehicles',
    Saturn: 'discipline, work, delay, longevity, service and hard-won results',
    Rahu: 'obsession, ambition, foreign things, technology and the unconventional',
    Ketu: 'detachment, spirituality, past skill, sudden breaks and insight',
    Uranus: 'sudden change, invention and independence',
    Neptune: 'imagination, ideals, spirituality and confusion',
    Pluto: 'transformation, power and what is buried'
  },
  sign: ['bold, pioneering and impatient','steady, sensual and stubborn','curious, talkative and restless','nurturing, protective and moody','proud, warm and dramatic','precise, helpful and critical','balanced, charming and indecisive','intense, private and transformative','free-spirited, philosophical and blunt','ambitious, practical and reserved','original, humanitarian and detached','compassionate, intuitive and dreamy'],
  house: ['self, body and overall direction','family, savings and speech','courage, siblings, short travel and skills','home, mother, property and inner peace','children, creativity, romance and intelligence','health, debts, enemies and daily work','marriage, partnerships and contracts','longevity, secrets, sudden events and inheritance','luck, dharma, higher learning and long journeys','career, status and public reputation','gains, income, friends and fulfilled wishes','expenses, sleep, foreign lands and liberation'],
  nak: ['swift healer, fresh starts','restraint and the power to bear burdens','sharp, purifying fire','fertile, creative and attractive','seeking, gentle and curious','storm then renewal, sharp intellect','return of light, generous recovery','nourishing, dutiful, the most auspicious star','penetrating, mystical, hypnotic','ancestral, regal, tradition-bound','pleasure, rest, romance','patronage, friendship, reliability','skilful hands, wit and craft','brilliant design and beauty','independence, flexibility, trade','single-minded goals and triumph','devotion and friendship across distance','seniority, protection, responsibility','getting to the root, uprooting','invincibility and early victory','final, lasting victory','listening, learning, connection','wealth, rhythm and music','healing, secrecy, a hundred physicians','fiery idealism and transformation','depth, wisdom and steadiness','safe passage, nourishment and endings'],
  dasha: {
    Sun: 'recognition, authority figures and confidence come to the fore; good for leadership, watch ego clashes',
    Moon: 'emotional life, home and mother are central; public dealings, travel by water and changeable moods',
    Mars: 'high energy, property matters, competition and bold moves; channel the heat into effort',
    Rahu: 'ambition, sudden opportunities, foreign links and technology; exciting but can be restless or confusing',
    Jupiter: 'growth, learning, children, mentors and wealth; generally expansive and protective',
    Saturn: 'hard work, responsibility and slow, durable results; patience is rewarded, shortcuts are not',
    Mercury: 'study, business, communication and networking; a period for skills and deals',
    Ketu: 'detachment, inner work and endings that clear space; spiritual interests rise',
    Venus: 'love, marriage, comforts, art and money; a pleasant period if Venus is well placed'
  },
  fromMoon: ['the self – health and mood are in focus','money and family speech','courage and effort pay off','home and peace of mind','children, ideas and romance','overcoming rivals and illness','partners and travel','obstacles and hidden worries','luck and teachers','work and reputation','gains and wishes fulfilled','expenses and rest'],
  tara: ['Janma (birth star – go gently)','Sampat (wealth – favourable)','Vipat (danger – be careful)','Kshema (well-being – favourable)','Pratyak (obstacles – avoid new starts)','Sadhana (achievement – favourable)','Naidhana (setbacks – rest and avoid risks)','Mitra (friendly – favourable)','Param Mitra (very friendly – favourable)'],
  lucky: { // traditional associations of the ascendant lord
    Sun: ['Sunday','gold, orange','Ruby'], Moon: ['Monday','white, silver','Pearl'], Mars: ['Tuesday','red','Red coral'],
    Mercury: ['Wednesday','green','Emerald'], Jupiter: ['Thursday','yellow','Yellow sapphire'], Venus: ['Friday','white, pastel','Diamond / white sapphire'],
    Saturn: ['Saturday','dark blue, black','Blue sapphire (traditionally worn only after a trial)']
  },
  cities: [
    ['Kolkata, India',22.5726,88.3639,'Asia/Kolkata'],['New Delhi, India',28.6139,77.209,'Asia/Kolkata'],['Mumbai, India',19.076,72.8777,'Asia/Kolkata'],
    ['Bengaluru, India',12.9716,77.5946,'Asia/Kolkata'],['Chennai, India',13.0827,80.2707,'Asia/Kolkata'],['Hyderabad, India',17.385,78.4867,'Asia/Kolkata'],
    ['Pune, India',18.5204,73.8567,'Asia/Kolkata'],['Ahmedabad, India',23.0225,72.5714,'Asia/Kolkata'],['Jaipur, India',26.9124,75.7873,'Asia/Kolkata'],
    ['Lucknow, India',26.8467,80.9462,'Asia/Kolkata'],['Patna, India',25.5941,85.1376,'Asia/Kolkata'],['Guwahati, India',26.1445,91.7362,'Asia/Kolkata'],
    ['Bhubaneswar, India',20.2961,85.8245,'Asia/Kolkata'],['Varanasi, India',25.3176,82.9739,'Asia/Kolkata'],['Chandigarh, India',30.7333,76.7794,'Asia/Kolkata'],
    ['Shimla, India',31.1048,77.1734,'Asia/Kolkata'],['Leh, India',34.1526,77.5771,'Asia/Kolkata'],['Kochi, India',9.9312,76.2673,'Asia/Kolkata'],
    ['Siliguri, India',26.7271,88.3953,'Asia/Kolkata'],['Durgapur, India',23.5204,87.3119,'Asia/Kolkata'],['Kathmandu, Nepal',27.7172,85.324,'Asia/Kathmandu'],
    ['Dhaka, Bangladesh',23.8103,90.4125,'Asia/Dhaka'],['Colombo, Sri Lanka',6.9271,79.8612,'Asia/Colombo'],['Karachi, Pakistan',24.8607,67.0011,'Asia/Karachi'],
    ['Dubai, UAE',25.2048,55.2708,'Asia/Dubai'],['Singapore',1.3521,103.8198,'Asia/Singapore'],['Tokyo, Japan',35.6762,139.6503,'Asia/Tokyo'],
    ['London, UK',51.5074,-0.1278,'Europe/London'],['Paris, France',48.8566,2.3522,'Europe/Paris'],['Berlin, Germany',52.52,13.405,'Europe/Berlin'],
    ['New York, USA',40.7128,-74.006,'America/New_York'],['San Francisco, USA',37.7749,-122.4194,'America/Los_Angeles'],['Chicago, USA',41.8781,-87.6298,'America/Chicago'],
    ['Toronto, Canada',43.6532,-79.3832,'America/Toronto'],['Sydney, Australia',-33.8688,151.2093,'Australia/Sydney'],['Melbourne, Australia',-37.8136,144.9631,'Australia/Melbourne']
  ]
};
