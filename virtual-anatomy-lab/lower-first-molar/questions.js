// Quiz questions. Not yet checked by a dentist or anatomist.
// topic, q question, why explanation, part the structure to colour afterwards, then one of:
//   a: answers with the correct one first (they are shuffled)  |  find: the part to touch, or a list of accepted parts
//   mark: adds a marker on that part, used together with a
// scene: how the model stands (layer, cut, hide, view)
{
const BARE = ['gum', 'bone', 'pdl', 'vessels'], cutTooth = { layer: 2, cut: true, hide: BARE }, wholeTooth = { layer: 2, cut: false, hide: BARE }, glass = { layer: 4, cut: false, hide: [...BARE, 'enamel', 'cementum', 'dentin'] };
const cheek = 'You are looking at a lower left molar from the cheek side.';
window.TOPICS = { enamel: 'Enamel', dentin: 'Dentin', pulp: 'Pulp', roots: 'Roots', canals: 'Root canals' };
window.QUESTIONS = [
  { topic: 'enamel', q: 'Touch the enamel.', find: 'enamel', part: 'enamel', why: 'Enamel is the outer layer of the crown. It is thickest over the cusps and ends at the neck of the tooth.', scene: cutTooth },
  { topic: 'enamel', q: 'About how much of enamel is mineral, by weight?', a: ['96%', '70%', '45%', '20%'], part: 'enamel', why: 'Enamel is about 96% mineral, which makes it the hardest tissue in the body.', scene: cutTooth },
  { topic: 'enamel', q: 'Why can the body not grow new enamel after a tooth erupts?', a: ['The cells that made it are lost', 'Saliva dissolves new enamel', 'Its blood vessels close', 'The dentin blocks it'], part: 'enamel', why: 'Ameloblasts make enamel, and they are lost by the time the tooth erupts. Very early decay can still remineralise.', scene: cutTooth },
  { topic: 'enamel', q: 'Where is enamel thickest on this tooth?', a: ['Over the cusps', 'At the neck', 'Over the roots', 'Around the pulp'], part: 'enamel', why: 'Enamel is thickest over the cusps, where chewing forces are high, and thins to an edge at the neck.', scene: cutTooth },
  { topic: 'enamel', q: 'What is the line where enamel meets cementum called?', a: ['Cementoenamel junction', 'Dentinoenamel junction', 'Apical foramen', 'Furcation'], part: 'cej', why: 'The cementoenamel junction marks the neck of the tooth. Attachment loss is measured from it.', scene: wholeTooth },

  { topic: 'dentin', q: 'Touch the dentin.', find: 'dentin', part: 'dentin', why: 'Dentin lies under the enamel in the crown and under the cementum in the root. It surrounds the pulp.', scene: cutTooth },
  { topic: 'dentin', q: 'Which tissue forms most of the tooth?', a: ['Dentin', 'Enamel', 'Cementum', 'Pulp'], part: 'dentin', why: 'Dentin makes up most of both the crown and the roots.', scene: cutTooth },
  { topic: 'dentin', q: 'What runs through dentin from the pulp outwards?', a: ['Dentinal tubules', 'Enamel rods', 'Periodontal fibres', 'Salivary ducts'], part: 'dentin', why: 'Dentinal tubules run through the dentin. They help to explain why exposed dentin can be sensitive.', scene: cutTooth },
  { topic: 'dentin', q: 'Which cells form dentin?', a: ['Odontoblasts', 'Ameloblasts', 'Osteoclasts', 'Cementoblasts'], part: 'chamber', why: 'Odontoblasts line the edge of the pulp and can go on forming dentin through life.', scene: cutTooth },
  { topic: 'dentin', q: 'Which statement about dentin and enamel is correct?', a: ['Dentin is more elastic than enamel', 'Dentin is harder than enamel', 'Enamel lies under dentin', 'Decay spreads slower in dentin'], part: 'dentin', why: 'Dentin is less hard but more elastic, so it supports the brittle enamel. Decay spreads faster in dentin than in enamel.', scene: cutTooth },

  { topic: 'pulp', q: 'Touch the pulp chamber.', find: ['chamber', 'horn'], part: 'chamber', why: 'The pulp chamber is the wide space in the centre of the tooth. It narrows into the root canals.', scene: cutTooth },
  { topic: 'pulp', q: 'Which structure does the marker show?', mark: 'horn', a: ['Pulp horn', 'Root canal', 'Apical foramen', 'Furcation'], part: 'horn', why: 'A pulp horn is a point of the pulp chamber beneath a cusp. A deep cavity can open it by accident.', scene: { layer: 3, cut: true, hide: [...BARE, 'enamel', 'cementum'], view: { zoom: 1.6, py: 4 } } },
  { topic: 'pulp', q: 'What usually happens to the pulp chamber with age?', a: ['It becomes smaller', 'It becomes larger', 'It fills with enamel', 'It does not change'], part: 'chamber', why: 'Dentin continues to form on its walls, so the chamber becomes smaller. This can make root canal treatment harder.', scene: cutTooth },
  { topic: 'pulp', q: 'What does the pulp contain?', a: ['Blood vessels, nerves and cells', 'Only air', 'Enamel rods', 'Bone marrow'], part: 'chamber', why: 'The pulp is soft tissue with blood vessels, nerves, odontoblasts and other cells.', scene: { ...cutTooth, hide: ['gum', 'bone', 'pdl'] } },
  { topic: 'pulp', q: 'Why does pressure rise quickly when the pulp is inflamed?', a: ['It sits inside hard walls', 'It has no blood supply', 'It is surrounded by gum', 'It is made of mineral'], part: 'chamber', why: 'Dentin walls cannot stretch, so even a little swelling raises the pressure and can cause strong pain.', scene: cutTooth },

  { topic: 'roots', q: 'Touch the mesial root.', hint: cheek, find: 'mRoot', part: 'mRoot', why: 'The mesial root is nearer the front of the mouth. On a lower left molar seen from the cheek side, it is on your left.', scene: wholeTooth },
  { topic: 'roots', q: 'Touch the distal root.', hint: cheek, find: 'dRoot', part: 'dRoot', why: 'The distal root is nearer the back of the mouth. It is usually straighter than the mesial root.', scene: wholeTooth },
  { topic: 'roots', q: 'Which structure does the marker show?', mark: 'furc', a: ['Furcation', 'Central fossa', 'Pulp horn', 'Apical foramen'], part: 'furc', why: 'The furcation is where the roots separate. It is hard to clean once periodontitis exposes it.', scene: { ...wholeTooth, view: { tilt: -.15 } } },
  { topic: 'roots', q: 'How many roots does a lower first molar usually have?', a: ['Two: mesial and distal', 'One', 'Three: two buccal and one palatal', 'Four'], part: 'roots', why: 'It usually has a mesial and a distal root. Two buccal roots and one palatal root is the upper first molar.', scene: wholeTooth },
  { topic: 'roots', q: 'Which tissue covers the dentin of the root?', a: ['Cementum', 'Enamel', 'Pulp', 'Gum'], part: 'cementum', why: 'Cementum is a thin layer over the root. It anchors the fibres of the periodontal ligament.', scene: cutTooth },

  { topic: 'canals', q: 'Touch a root canal.', find: 'canal', part: 'canal', why: 'Root canals run from the pulp chamber to the tips of the roots.', scene: cutTooth },
  { topic: 'canals', q: 'Which canal does the marker show?', hint: cheek, mark: 'dCanal', a: ['Distal canal', 'Mesiobuccal canal', 'Mesiolingual canal', 'Palatal canal'], part: 'dCanal', why: 'The distal canal is in the distal root, nearer the back of the mouth. There is no palatal canal in a lower tooth.', scene: glass },
  { topic: 'canals', q: 'What is the most common number of canals in a lower first molar?', a: ['Three', 'One', 'Two', 'Six'], part: 'canal', why: 'Three is most common: two in the mesial root and one in the distal root. Four is also frequent.', scene: glass },
  { topic: 'canals', q: 'Which root usually holds two canals?', a: ['The mesial root', 'The distal root', 'Neither root', 'The palatal root'], part: 'mbCanal', why: 'About 94% of mesial roots have two canals: mesiobuccal and mesiolingual.', scene: glass },
  { topic: 'canals', q: 'What is the main opening at the end of a root canal called?', a: ['Apical foramen', 'Mental foramen', 'Pulp horn', 'Gingival sulcus'], part: 'canal', why: 'Vessels and nerves enter the pulp through the apical foramen, at or near the root tip.', scene: cutTooth }];
}
