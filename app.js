// Dane menu – pole "img" wskazuje nazwę pliku zdjęcia w tym samym folderze (np. "img/zapiekanka.jpg")
const menuData = [
  { cat: "Zapiekanki", name: "PRL", desc: "Sos, pieczarki, ser", price: "20,00 zł", img: "zapiekanka-prl.jpg" },
  { cat: "Zapiekanki", name: "Strzecha", desc: "Sos, pieczarki, ogórek, ser, szynka", price: "24,00 zł", img: "zapiekanka-strzecha.jpg" },
  { cat: "Zapiekanki", name: "Mocny Żuber", desc: "Sos, pieczarki, ser, salami lub szynka, szczypiorek", price: "24,00 zł", img: "zapiekanka-mocny-zuber.jpg" },
  { cat: "Zapiekanki", name: "Kinder", desc: "Sos, ser, szynka", price: "18,00 zł", img: "zapiekanka-kinder.jpg" },
  { cat: "Zapiekanki", name: "Chicken", desc: "Sos, ser, kurczak, szynka", price: "23,00 zł", img: "zapiekanka-chicken.jpg" },
  { cat: "Zapiekanki", name: "Extra Buła", desc: "Sos, 4 własne składniki", price: "27,00 zł", img: "zapiekanka-extra-bula.jpg" },
  { cat: "Zapiekanki", name: "Bekon", desc: "Sos, boczek, cebula, ser", price: "24,00 zł", img: "zapiekanka-bekon.jpg" },
  { cat: "Zapiekanki", name: "Serowa", desc: "Sos, ser mozzarella, ser pleśniowy, ser camembert, rukola", price: "25,00 zł", img: "zapiekanka-serowa.jpg" },
  { cat: "Zapiekanki", name: "Bawarska", desc: "Sos, boczek, ser, pieczarki, salami, papryczki jalapeño", price: "26,00 zł", img: "zapiekanka-bawarska.jpg" },
  { cat: "Zapiekanki", name: "Na Lekko", desc: "Sos, rukola, pieczarki, pomidor, kukurydza", price: "24,00 zł", img: "zapiekanka-na-lekko.jpg" },
  { cat: "Zapiekanki", name: "Wiejski Raj", desc: "Sos, ser, ogórek, kiełbasa, kabanosy, pieczarki, pomidor, kukurydza", price: "28,00 zł", img: "zapiekanka-wiejski-raj.jpg" },
  { cat: "Burgery", name: "Klasyk", desc: "Wołowina 100 g lub 200 g, sałata lodowa, pomidor, ogórek kiszony, sos autorski, ser cheddar", portion: "mała / duża", price: "26 / 32 zł", img: "burger-klasyk.jpg" },
  { cat: "Burgery", name: "Bekon Smash", desc: "Wołowina 100 g lub 200 g, sałata lodowa, pomidor, bekon, ogórek kiszony, ser cheddar, sos autorski", portion: "mała / duża", price: "27 / 33 zł", img: "burger-bekon-smash.jpg" },
  { cat: "Burgery", name: "Serowa Bomba", desc: "Wołowina 100 g lub 200 g, ser cheddar, ser panierowany, sałata, pomidor, ogórek kiszony, cebulka prażona, sos autorski", portion: "mała / duża", price: "28 / 35 zł", img: "burger-serowa-bomba.jpg" },
  { cat: "Burgery", name: "Ostra Jazda", desc: "Wołowina 100 g lub 200 g, sałata, cebula, papryczki jalapeño, ser cheddar, sos autorski", portion: "mała / duża", price: "27 / 33 zł", img: "burger-ostra-jazda.jpg" },
  { cat: "Burgery", name: "Oklahoma", desc: "Wołowina 100 g lub 200 g, ser cheddar, cebula biała, sos autorski", portion: "mała / duża", price: "25 / 31 zł", img: "burger-oklahoma.jpg" },
  { cat: "Burgery", name: "Hamburger", desc: "Klasyczny hamburger w wersji małej lub dużej", portion: "mała / duża", price: "14 / 23 zł", img: "hamburger.jpg" },
  { cat: "Burgery", name: "Cheeseburger", desc: "Klasyczny cheeseburger w wersji małej lub dużej", portion: "mała / duża", price: "15 / 24 zł", img: "cheeseburger.jpg" },
  { cat: "Grill", name: "Kiełbasa z grilla", desc: "Tradycyjna kiełbasa grillowana podawana z musztardą, ketchupem i świeżym pieczywem", portion: "250 g", price: "20,00 zł", img: "kielbasa.jpg" },
  { cat: "Grill", name: "Karczek z grilla", desc: "Soczysty karczek grillowany, podawany ze świeżym pieczywem", price: "20,00 zł", img: "karczek.jpg" },
  { cat: "Dania gotowe", name: "Bogracz", desc: "Gęsty, pikantny gulasz z mięsem, papryką i ziemniakami", portion: "350 g", note: "Dostępne tylko w sezonie jesienno-zimowym", price: "16,00 zł", img: "bogracz.jpg" },
  { cat: "Dania gotowe", name: "Bigos", desc: "Tradycyjny bigos z kapusty i mięs", portion: "350 g", note: "Dostępne tylko w sezonie jesienno-zimowym", price: "16,00 zł", img: "bigos.jpg" },
  { cat: "Dania gotowe", name: "Żurek", desc: "Aromatyczny żurek z kiełbasą", portion: "350 g", note: "Dostępne tylko w sezonie jesienno-zimowym", price: "16,00 zł", img: "zurek.jpg" },
  { cat: "Dania gotowe", name: "Flaki", desc: "Klasyczne flaki wołowe w aromatycznym wywarze", portion: "350 g", note: "Dostępne tylko w sezonie jesienno-zimowym", price: "16,00 zł", img: "flaki.jpg" },
  { cat: "Dania gotowe", name: "Fasolka", desc: "Fasolka po bretońsku z kiełbasą w sosie pomidorowym", portion: "350 g", note: "Dostępne tylko w sezonie jesienno-zimowym", price: "16,00 zł", img: "fasolka.jpg" },
  { cat: "Przekąski", name: "Frytki", desc: "Złociste, chrupiące frytki w porcji małej lub dużej", portion: "mała / duża", price: "5 / 10 zł", img: "frytki.jpg" },
  { cat: "Przekąski", name: "Łódeczki", desc: "Ziemniaczane łódeczki w porcji małej lub dużej", portion: "mała / duża", price: "6 / 12 zł", img: "lodeczki.jpg" },
  { cat: "Przekąski", name: "Krążki cebulowe", desc: "Chrupiące krążki cebulowe w złocistej panierce z sosem czosnkowym", portion: "180 g", price: "15,00 zł", img: "krazki.jpg" },
  { cat: "Przekąski", name: "Chipsy Lay's", desc: "Chipsy ziemniaczane Lay's Green Onion", price: "5,00 zł", img: "lays.jpg" },
  { cat: "Przekąski", name: "Paluszki Beskidzkie", desc: "Chrupiące paluszki Beskidzkie", price: "5,00 zł", img: "paluszki.jpg" },
  { cat: "Przekąski", name: "Orzeszki", desc: "Orzeszki ziemne w puszce", price: "10,00 zł", img: "paluszki.jpg" },
  { cat: "Napoje zimne", name: "Coca-Cola / Coca-Cola Zero (butelka)", desc: "Schłodzony napój gazowany w butelce", portion: "500 ml", price: "10,00 zł", img: "cola-butelka.jpg" },
  { cat: "Napoje zimne", name: "Coca-Cola (puszka)", desc: "Schłodzony napój gazowany w puszce", portion: "330 ml", price: "8,00 zł", img: "cola-puszka.jpg" },
  { cat: "Napoje zimne", name: "Fanta (butelka)", desc: "Schłodzony napój gazowany w butelce", portion: "500 ml", price: "10,00 zł", img: "fanta.jpg" },
  { cat: "Napoje zimne", name: "Red Bull", desc: "Napój energetyczny w puszce", portion: "330 ml", price: "12,00 zł", img: "redbull.jpg" },
  { cat: "Napoje zimne", name: "Woda mineralna", desc: "Woda niegazowana lub gazowana", price: "6,00 zł", img: "woda.jpg" },
  { cat: "Napoje zimne", name: "Sok pomidorowy", desc: "Schłodzony sok pomidorowy", portion: "330 ml", price: "6,00 zł", img: "sok.jpg" },
  { cat: "Napoje zimne", name: "Sok Tarczyn", desc: "Jabłko, pomarańcza, czarna porzeczka", price: "6,00 zł", img: "sok.jpg" },
  { cat: "Napoje zimne", name: "Tymbark", desc: "Jabłko–mięta, jabłko–wiśnia", price: "6,00 zł", img: "tymbark.jpg" },
  { cat: "Alkohole mocne", group: "Wódki", name: "Absolut", desc: "Wódka", portion: "40 ml", price: "10,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Wódki", name: "Finlandia", desc: "Wódka", portion: "40 ml", price: "9,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Wódki", name: "Zubrówka Biała", desc: "Wódka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Wódki", name: "Wyborowa", desc: "Wódka", portion: "40 ml", price: "8,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Wódki", name: "Stock", desc: "Wódka", portion: "40 ml", price: "8,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Wódki smakowe", name: "Lubelska Cytrynowa", desc: "Wódka smakowa", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Wódki smakowe", name: "Żołądkowa Gorzka", desc: "Wódka smakowa", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Pistacjowa", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Błogi Karmel", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Pigwowa", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Orzech Laskowy", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Kawowa", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Malinowa", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Wiśniowa", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Truskawkowa", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Śliwkowa", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Morelowa", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Nalewki", name: "Soplica Egzotyczna", desc: "Nalewka", portion: "40 ml", price: "7,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Whisky", name: "Chivas Regal 12", desc: "Whisky szkocka", portion: "40 ml", price: "15,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Whisky", name: "Jack Daniel's", desc: "Whiskey tennessee", portion: "40 ml", price: "15,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Whisky", name: "Jameson", desc: "Whiskey irlandzka", portion: "40 ml", price: "13,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Whisky", name: "Ballantine's", desc: "Whisky szkocka", portion: "40 ml", price: "12,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Whisky", name: "Grant's", desc: "Whisky szkocka", portion: "40 ml", price: "12,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Rumy", name: "Captain Morgan Spiced Gold", desc: "Rum", portion: "40 ml", price: "11,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Rumy", name: "Bacardi Carta Blanca", desc: "Rum", portion: "40 ml", price: "13,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Rumy", name: "Bacardi Spiced", desc: "Rum", portion: "40 ml", price: "13,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Rumy", name: "Havana Club", desc: "Rum", portion: "40 ml", price: "13,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Likiery i aperitify", name: "Jägermeister", desc: "Likier ziołowy", portion: "40 ml", price: "12,00 zł", img: "alkohole.jpg" },
  { cat: "Alkohole mocne", group: "Likiery i aperitify", name: "Campari", desc: "Aperitif", portion: "40 ml", price: "13,00 zł", img: "alkohole.jpg" },
  { cat: "Piwa", name: "Piwo lane", desc: "Piwo z kranu, podawane schłodzone", portion: "500 ml", price: "11,00 zł", img: "piwo-lane.jpg" },
  { cat: "Piwa", name: "Piwo lane małe", desc: "Piwo z kranu, podawane schłodzone", portion: "330 ml", price: "10,00 zł", img: "piwo-lane.jpg" },
  { cat: "Piwa", name: "Książęce Pszeniczne", desc: "Piwo pszeniczne w butelce", price: "11,00 zł", img: "ksiazece.jpg" },
  { cat: "Piwa", name: "Żywiec", desc: "Piwo jasne w butelce", price: "11,00 zł", img: "zywiec.jpg" },
  { cat: "Piwa", name: "Tyskie", desc: "Piwo jasne w butelce", price: "11,00 zł", img: "tyskie.jpg" },
  { cat: "Piwa", name: "Lech", desc: "Piwo jasne w butelce", price: "11,00 zł", img: "lech.jpg" },
  { cat: "Piwa", name: "Żubr", desc: "Piwo jasne w butelce", price: "11,00 zł", img: "zubr.jpg" },
  { cat: "Piwa", name: "Desperados", desc: "Piwo smakowe z nutą tequili", price: "11,00 zł", img: "desperados.jpg" },
  { cat: "Piwa", name: "Jack Watermelon Margarita", desc: "Piwo smakowe, arbuz i margarita", price: "11,00 zł", img: "jack.jpg" },
  { cat: "Napoje bezalkoholowe", name: "Żywiec 0.0", desc: "Piwo bezalkoholowe w butelce", price: "11,00 zł", img: "zywiec-0.jpg" },
  { cat: "Napoje bezalkoholowe", name: "Tyskie 0.0", desc: "Piwo bezalkoholowe w butelce", price: "11,00 zł", img: "tyskie-0.jpg" },
  { cat: "Napoje bezalkoholowe", name: "Heineken 0.0", desc: "Piwo bezalkoholowe w butelce", price: "11,00 zł", img: "heineken-0.jpg" },
  { cat: "Napoje bezalkoholowe", name: "Lech Free 0.0 limonka", desc: "Piwo bezalkoholowe z nutą limonki", price: "11,00 zł", img: "lech-free.jpg" }
];

const catIcons = {
  all: 'grid', Zapiekanki: 'sandwich', Burgery: 'burger', Grill: 'flame', 'Dania gotowe': 'flame',
  'Przekąski': 'cookie', 'Piwo lane': 'beer', 'Piwa': 'beer', 'Alkohole mocne': 'glass', 'Napoje zimne': 'cup', 'Napoje bezalkoholowe': 'leaf'
};
const svgIcon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

const menuGrid = document.getElementById('menuGrid');
const filterBtns = document.querySelectorAll('.filter-btn');
const modal = document.getElementById('productModal');
const closeModalBtn = document.getElementById('closeModal');
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');
const desktopQuery = window.matchMedia('(min-width: 1024px)');

let currentCategory = 'Zapiekanki';
let lastFocused = null;

filterBtns.forEach(btn => btn.insertAdjacentHTML('afterbegin', svgIcon(catIcons[btn.dataset.cat])));

// Menu mobilne
function setNav(open) {
  mainNav.classList.toggle('open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Zamknij menu' : 'Otwórz menu');
}

menuToggle.addEventListener('click', () => setNav(!mainNav.classList.contains('open')));
mainNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setNav(false)));
desktopQuery.addEventListener('change', e => { if (e.matches) setNav(false); });

// Renderowanie kart menu
function renderMenu() {
  menuGrid.innerHTML = '';
  let lastGroup = '';
  menuData
    .filter(item => currentCategory === 'all' || item.cat === currentCategory)
    .forEach(item => {
      if (currentCategory !== 'all' && item.group && item.group !== lastGroup) {
        const h = document.createElement('h3');
        h.className = 'menu-group';
        h.textContent = item.group;
        menuGrid.appendChild(h);
      }
      lastGroup = item.group || '';
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'menu-card';
      card.setAttribute('aria-label', `${item.name}, ${item.price}. Pokaż szczegóły`);
      card.innerHTML = `
        <span class="card-main">
          <span class="dish-icon">${svgIcon(catIcons[item.cat] || 'utensils')}</span>
          <span class="card-body">
            <span class="card-top">
              <span class="dish-category">${item.group || item.cat}</span>
              ${item.portion ? `<span class="dish-portion">${item.portion}</span>` : ''}
            </span>
            <span class="card-header">
              <span class="dish-name">${item.name}</span>
              <span class="dish-price">${item.price}</span>
            </span>
            <span class="dish-desc">${item.desc}</span>
          </span>
        </span>
        ${item.note ? `<span class="dish-note">* ${item.note}</span>` : ''}
        <span class="click-hint">${svgIcon('eye')} Kliknij, aby zobaczyć zdjęcie</span>
      `;
      card.addEventListener('click', () => openModal(item));
      menuGrid.appendChild(card);
    });
}

// Filtry kategorii
filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    currentCategory = btn.dataset.cat;
    renderMenu();
  });
});

// Modal z podglądem
function openModal(item) {
  const modalImg = document.getElementById('modalImg');
  const modalFallback = document.getElementById('modalFallback');

  modalImg.style.display = 'block';
  modalFallback.style.display = 'none';
  modalImg.src = item.img;
  modalImg.alt = item.name;

  document.getElementById('modalIcon').innerHTML = svgIcon(catIcons[item.cat] || 'utensils');
  document.getElementById('modalCategory').textContent = item.cat;
  document.getElementById('modalPortion').textContent = item.portion || '';
  document.getElementById('modalTitle').textContent = item.name;
  document.getElementById('modalPrice').textContent = item.price;
  document.getElementById('modalDesc').textContent = item.desc;
  const modalNote = document.getElementById('modalNote');
  modalNote.textContent = item.note ? `* ${item.note}` : '';
  modalNote.hidden = !item.note;

  lastFocused = document.activeElement;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  closeModalBtn.focus();
}

function closeModal() {
  if (!modal.classList.contains('open')) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('no-scroll');
  if (lastFocused) lastFocused.focus();
}

closeModalBtn.addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeModal();
    if (mainNav.classList.contains('open')) { setNav(false); menuToggle.focus(); }
  }
});

// Status otwarcia (czas Polski)
const openingHours = { 0: [15, 22], 1: null, 2: [13, 22], 3: [13, 22], 4: [13, 22], 5: [13, 22], 6: [13, 22] };

function updateOpenStatus() {
  const el = document.getElementById('openStatus');
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Warsaw', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(new Date());
  const get = type => parts.find(p => p.type === type).value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  const sec = (parseInt(get('hour'), 10) % 24) * 3600 + parseInt(get('minute'), 10) * 60 + new Date().getSeconds();
  const hour = sec / 3600;
  const today = openingHours[day];

  let text, open = false;
  if (today && hour >= today[0] && hour < today[1]) {
    text = 'Otwarte';
    open = true;
  } else {
    let wait = null;
    for (let i = 0; i < 8 && wait === null; i++) {
      const h = openingHours[(day + i) % 7];
      if (!h) continue;
      const t = i * 86400 + h[0] * 3600 - sec;
      if (t > 0) wait = t;
    }
    const hh = Math.floor(wait / 3600), mm = Math.floor(wait % 3600 / 60), ss = wait % 60;
    const p = n => String(n).padStart(2, '0');
    text = 'Zamknięte · otwarcie za ' + p(hh) + ':' + p(mm) + ':' + p(ss);
  }
  if (el.textContent !== text) el.textContent = text;
  el.classList.toggle('is-open', open);
  el.hidden = false;
}

updateOpenStatus();
setInterval(updateOpenStatus, 1000);

renderMenu();

// Obsługa brakujących zdjęć (zamiast atrybutów onerror, bo CSP ich nie dopuszcza)
document.querySelectorAll('.gallery-item img').forEach(img => {
  const hide = () => { const fig = img.closest('figure'); if (fig) fig.hidden = true; };
  if (img.complete && img.naturalWidth === 0) hide();
  else img.addEventListener('error', hide);
});
modalImg.addEventListener('error', () => {
  modalImg.style.display = 'none';
  modalFallback.style.display = 'block';
});
