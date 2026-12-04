/* The websites on the TV wall. To add a site: add an entry here and drop screenshots in assets/img/sites/
   named <slug>.webp (800x500 desktop), <slug>-long.webp (optional, taller scroll capture), <slug>-m.webp (390x844 mobile)
   and <slug>-t.webp (400x250 thumbnail). Set live:false to show the channel as off air. */
window.CST_SITES = [
  { slug: 'therapydent', long: true, name: 'Therapy Dent', url: 'https://therapydent.ro/', live: true, genre: 'Medical drama, but calm',
    blurb: 'A dental clinic in Bucharest that treats the fear of dentists with guided meditation. Treatments, prices, the team, an anxiety-therapy programme and a blog, in Romanian and English.',
    quip: 'Dentists, but relaxing. I know. I was surprised too.' },
  { slug: 'evrika', long: true, name: 'Școala Evrika', url: 'https://scoala-evrika.ro/', live: true, genre: 'Educational programming',
    blurb: 'A private school with two campuses and a motto about doing school "like in the good old days". Admissions, fees, events and a visit-booking pop-up for parents.',
    quip: 'A school website that parents can actually navigate. Rare species.' },
  { slug: 'ionmarin', long: true, name: 'Ion Marin', url: 'https://ionmarin.ro/', live: true, genre: 'Classical music special',
    blurb: 'The official site of conductor Ion Marin: portrait, achievements, discography with track lists, and a photo gallery, in a dark concert-hall design.',
    quip: 'Building a site for a world-class conductor. No pressure. None at all.' },
  { slug: 'pasiprinlume', long: true, name: 'Pași prin Lume', url: 'https://pasiprinlume.org/', live: true, genre: 'Documentary',
    blurb: 'A civic and educational NGO from Botoșani county working on human rights and community projects. Story, team, projects, impact numbers and partners.',
    quip: 'From my home county. Good people doing good things.' },
  { slug: 'seasunandfun', long: true, name: 'Sea, Sun & Fun', url: 'https://seasunandfun.com/', live: true, genre: 'Travel show',
    blurb: 'Family-run holiday homes in Las Lagunas, Spain, and Palanga and Šventoji, Lithuania. Listings, a four-step booking guide, local guides and a help centre, in English.',
    quip: 'Two countries, two seas, one booking flow.' },
  { slug: 'autor', long: true, name: 'Ciprian Mitoceanu, author', url: 'https://ciprian-mitoceanu.com/', live: true, genre: 'Late-night horror',
    blurb: 'Home of Romanian author Ciprian Mitoceanu: thrillers, horror and satire, with new titles, reader reviews, an author bio and a blog.',
    quip: 'Same name, different Ciprian. This one writes horror novels.' },
  { slug: 'enkidu', long: true, name: 'Enkidu Media', url: 'https://enkidumedia.com/', live: true, genre: 'Behind the scenes',
    blurb: "The agency's own site: websites, online stores, SEO and maintenance, a portfolio, and a very large planet.",
    quip: 'The agency I started at sixteen. Yes, the hero is an entire planet. Go big.' },
  { slug: 'scorpion', name: 'Scorpion Instal Construct', url: 'https://scorpioninstalconstruct.ro/', live: true, genre: 'Home improvement',
    blurb: 'Gas, heating, plumbing, sewage and industrial installations, on a site built to turn ad clicks into quote requests.',
    quip: 'Built to convert ads into phone calls. Pipes not included.' },
  { slug: 'vremevet', name: 'VremeVet', url: 'https://www.farmacieveterinara.vremevet.ro/', live: true, genre: 'Pets and nature',
    blurb: 'An online veterinary pharmacy and pet shop: medicines, food and accessories for dogs, cats, birds, fish, reptiles, rodents and farm animals, with cart, wishlist and filters.',
    quip: 'Gus has opinions about the rodent section.' }
];
