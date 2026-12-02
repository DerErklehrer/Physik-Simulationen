import {chromium} from 'playwright';import {mkdir} from 'node:fs/promises';
const base=process.env.QA_BASE||'http://127.0.0.1:8765',out=process.env.QA_OUT||'/tmp/math-navigation';await mkdir(out,{recursive:true});const browser=await chromium.launch({headless:true});
const slugs=['einheitskreis','welches-verfahren','pythagoras','rechtwinkliges-dreieck','sinussatz','kosinussatz','sinusflaeche','tangens-steigung','trigonometrische-gleichungen','trigonometrie','skalarprodukt'];
let count=0;try{for(const [mode,width,height]of [['desktop',1366,900],['mobile',390,844]]){
 const p=await browser.newPage({viewport:{width,height}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const ready=async()=>{if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2))throw Error('Übersicht zu breit: '+p.url())};
 const shot=async name=>{await ready();await p.screenshot({path:out+'/'+mode+'-'+name+'.png',fullPage:true})};
 await p.goto(base+'/mathematik-realschule/',{waitUntil:'networkidle'});await shot('mathematik-realschule');
 await p.locator('a.card[href="8-i/"]').click();if(!p.url().endsWith('/mathematik-realschule/8-i/'))throw Error('Mathematik 8 I fehlt');await shot('mathematik-8-i');if(!await p.getByRole('heading',{name:'Mathematik 8 I',exact:true}).isVisible())throw Error('Übersicht 8 I fehlt');await p.getByRole('link',{name:'← Mathematik Realschule',exact:true}).click();

 await p.locator('a.card[href="10-i/"]').click();if(!p.url().endsWith('/mathematik-realschule/10-i/'))throw Error('Jahrgangsübersicht');await shot('mathematik-10-i');
 await p.locator('a.card[href="../../mathematik-10/"]').click();if(await p.locator('.grid a.card').count()!==11)throw Error('Trigonometrie unvollständig');await shot('trigonometrie');
 await p.locator('a.card[href="../skalarprodukt/"]').click();
 if(!p.url().endsWith('/skalarprodukt/'))throw Error('Lernseite Skalarprodukt');
 const checkTopic = async id => {
   const visible = await p.locator('main > section:visible').evaluateAll(sections => sections.map(section => section.id));
   const active = await p.locator('.sections [aria-current="page"]').getAttribute('href');
   if (visible.join() !== id || active !== '#' + id) throw Error('Einzelansicht: ' + id);
   await ready();
 };
 await checkTopic('berechnen');
 await p.getByRole('button', {name:'Weiter', exact:true}).click();
 await checkTopic('orthogonalitaet');
 await p.getByRole('button', {name:'Zurück', exact:true}).click();
 await checkTopic('berechnen');
 await p.locator('.sections a[href="#winkel"]').click();
 await checkTopic('winkel');
 if (!await p.locator('#angle-figure').isVisible()) throw Error('Winkelgrafik fehlt');
 if (await p.locator('#angle-figure .vector-label use').count() !== 2) throw Error('Pfeile über den Vektorbuchstaben fehlen');
 await p.getByRole('button', {name:'90°', exact:true}).click();
 if (await p.locator('#angle').inputValue() !== '90' || await p.locator('#dot-value').innerText() !== '0' || !await p.locator('#right-dot').isVisible()) throw Error('90°-Voreinstellung');
 await p.getByRole('button', {name:'Zufällige Position', exact:true}).click();
 const randomAngle = await p.locator('#angle').inputValue();
 if (randomAngle === '90' || await p.locator('#angle-value').textContent() !== randomAngle+'°' || await p.locator('#right-dot').isVisible()) throw Error('Zufälliger Winkel');
 for(const [angle,dot] of [[0,'12'],[90,'0'],[180,'-12']]){
   await p.locator('#angle').evaluate((input,value)=>{input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}))},angle);
   if(await p.locator('#dot-value').innerText()!==dot)throw Error('Skalarprodukt beim Winkel '+angle);
 }
 await p.getByRole('button', {name:'Weiter', exact:true}).click();
 await checkTopic('abstand');
 if (!await p.locator('#abstand figure svg').isVisible()) throw Error('Abstandsgrafik fehlt');
 await p.goBack();
 await checkTopic('winkel');
 await p.goto(base+'/skalarprodukt/#ueben');
 await checkTopic('ueben');
 if (!await p.getByRole('button', {name:'Weiter', exact:true}).isDisabled()) throw Error('Ende der Lernseite');
 await p.getByRole('link', {name:'Abschlussprüfungen', exact:true}).click();
 await ready();
 const examList = p.url();
 if (!examList.endsWith('/skalarprodukt/pruefungen/')) throw Error('Prüfungsübersicht');
 for (const [label, part, steps] of [['2023 A1','A 1',2],['2025 B4.4','B 4.4',1],['2026 B4.2','B 4.2',1]]) {
   await p.getByRole('link', {name:label, exact:true}).click();
   const selected = label.startsWith('2026') ? p.locator('#parttag') : p.locator('#parts button[aria-pressed="true"]');
   if ((await selected.textContent()).trim() !== part) throw Error('Direktlink ' + label);
   for (let step=0; step<steps; step++) await p.locator('#next').click();
   const hasSymbol = await p.locator('#solution, #explain').first().evaluate(element =>
     /⊙|odot/.test(element.textContent) || Boolean(element.querySelector('mjx-c.mjx-c2299')));
   if (!hasSymbol) throw Error('ISB-Skalarproduktzeichen ' + label);
   await p.goto(examList);
 }
 await p.getByRole('link', {name:'← Skalarprodukt', exact:true}).click();
 await checkTopic('berechnen');
 await p.locator('[data-math-navigation] a').click();
 await p.locator('a.card[href="../sinussatz/"]').click();await p.locator('[data-math-navigation] a').click();if(!p.url().endsWith('/mathematik-10/'))throw Error('Rücklink Trigonometrie');
 await p.getByRole('link',{name:'Mathematik 10 I',exact:true}).click();await p.locator('a.card[href="../../abschlusspruefung/"]').click();if(await p.locator('a.card').count()!==7)throw Error('Prüfungsjahrgänge oder Nachtermine fehlen');for(const year of[2024,2025])if(await p.locator('a.card[href="'+year+'/nachtermin/"]').count()!==1)throw Error('Nachtermin fehlt '+year);await shot('abschlusspruefungen');
 await p.getByRole('link',{name:'Mathematik 10 I',exact:true}).click();if(!p.url().endsWith('/mathematik-realschule/10-i/'))throw Error('Rücklink Abschlussprüfungen');
 await p.getByRole('link',{name:'← Mathematik Realschule',exact:true}).click();if(!p.url().endsWith('/mathematik-realschule/'))throw Error('Rücklink Realschule');
 for(const slug of slugs){const response=await p.goto(base+'/'+slug+'/',{waitUntil:'networkidle'});if(response.status()!==200)throw Error('Direktlink '+slug);if(!await p.locator('h1').count())throw Error('Inhalt fehlt '+slug);const nav=p.locator('[data-math-navigation]');if(!await nav.isVisible())throw Error('Navigation fehlt '+slug);const box=await nav.boundingBox();if(box.x<0||box.x+box.width>width+2)throw Error('Navigation zu breit '+slug);count++}
 if(errors.length)throw Error(errors.join('; '));console.log(mode+': Hierarchie, Rückwege, 11 Trigonometrie-Kacheln, 5 Prüfungsübersichten und 11 Direktziele bestanden.');await p.close();
}}finally{await browser.close()}console.log(count+' direkte QR-/Seitenziele auf Desktop/Mobil erreichbar.');
