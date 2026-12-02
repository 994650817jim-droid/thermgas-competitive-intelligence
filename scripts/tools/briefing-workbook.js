const { included } = require('../facility-scope');

// Keep the presentation tabs compact while retaining each original research table.
module.exports = function organize({ wb, sheet, deck, sources, facilities, ms, geo, tracker }) {
  const get = name => wb.getWorksheet(name);
  const put = (name, address, value) => { get(name).getCell(address).value = value; };
  const jump = (text, tab, cell = 'A1') => ({ formula: `HYPERLINK("#'${tab.replaceAll("'", "''")}'!${cell}","${text.replaceAll('"','""')}")`, result:text });
  const names = { Presentation: 'Briefing', Battery_projects: 'Battery plants', Semiconductor_fabs: 'Semiconductor fabs', Battery_threats: 'Competition', Sources: 'Source index' };
  for (const [original, replacement] of Object.entries(names)) get(original).name = replacement;
  const guide = get('README');
  guide.getCell('A1').value = 'Appendix guide | research evidence';
  guide.getCell('B4').value = 'Open the first six blue tabs for the presentation. Gray tabs contain the supporting data. Select a worksheet name below to jump to it.';
  guide.eachRow((r, i) => {
    if (i < 9) return;
    const target = names[r.getCell(1).text] || r.getCell(1).text;
    r.getCell(1).value = jump(target, target);
  });
  guide.addRow([jump('Data centers', 'Data centers'), 'Three presentation states, New Mexico and the U.S. tracker total.']);
  guide.addRow([jump('Tracker records', 'Tracker records'), 'Project-level announced amounts in original USD millions.']);
  const cols = (headers, keys, widths) => headers.map((h, i) => ({ h, k: keys[i], w: widths[i], wrap: 1 }));
  const raw = sheet('Tracker records', 'Data center tracker | project register',
    'Source M31. Amounts are announced investment in USD millions; blanks mean undisclosed. Withdrawn rows are retained here and excluded from rollups.',
    cols(['State','County FIPS','County','Project','Developer','Status','Announced ($M)','Timeline','Source ID'],
      ['state','fips','county','project','developer','status','amount_m','timeline',() => tracker.source],
      [10,15,28,53,45,22,20,62,13]), tracker.rows);
  const last = raw.rowCount;
  const rawCol = c => "'Tracker records'!$" + c + '$5:$' + c + '$' + last;
  const stateRows = new Map();
  function fillRollups(tab, geoColumn, rawKey, outputCols, valuesFor) {
    const ws = get(tab);
    const lastColumn = outputCols[3];
    ws.getCell(lastColumn + '4').value = 'Under-construction project value ($B)';
    ws.getCell(lastColumn + '4').style = ws.getCell('D4').style;
    ws.getColumn(lastColumn).width = 23;
    ws.autoFilter = 'A4:' + lastColumn + ws.rowCount;
    ws.eachRow((r, i) => {
      if (i < 5) return;
      const key = r.getCell(geoColumn).value;
      const [n,b,uc,ucb] = valuesFor(key, r.getCell('A').value);
      const geoMatch = rawCol(rawKey) + ',' + geoColumn + i + ',' + rawCol('F') + ',';
      const active = geoMatch + '"<>Withdrawn"';
      const building = geoMatch + '"Under construction"';
      const amounts = rawCol('G') + ',';
      const formulas = ['COUNTIFS('+active+')', 'SUMIFS('+amounts+active+')/1000', 'COUNTIFS('+building+')', 'SUMIFS('+amounts+building+')/1000'];
      [n,b,uc,ucb].forEach((result, j) => {
        const cell = r.getCell(outputCols[j]);
        cell.value = { formula: formulas[j], result };
        cell.numFmt = j % 2 ? '#,##0.0' : '#,##0';
      });
      if (tab === 'DataCenters_by_state') stateRows.set(key, i);
    });
  }
  fillRollups('DataCenters_by_state','A','A','CDEM', code => {
    const d=ms[code].data_centers; return [d.projects,d.announced_b,d.under_construction,d.uc_b];
  });
  fillRollups('DataCenters_by_county','B','B','DEFI',(fips, code) => {
    const d=geo.data_centers[code][fips]; return [d.n,d.b,d.uc,d.ucb];
  });
  const focus = [
    ['TX','Texas','Most projects and largest value under construction among the three presentation states.'],
    ['VA','Virginia','Highest announced investment among the three presentation states.'],
    ['GA','Georgia','Second by project count among the three presentation states.'],
    ['NM','New Mexico','Highest announced value across all states in this tracker.'],
    ['US','U.S. tracker total','Includes each retained project, including those with undisclosed investment.']
  ];
  const dc = sheet('Data centers','Data centers | project activity',
    'Texas, Virginia and Georgia are the presentation states. New Mexico provides national context. Amounts are announced values for whole projects.',
    cols(['Geography','Projects','Announced ($B)','Under construction','Value under construction ($B)','Interpretation','Source ID'],
      ['name','projects','value','count','building','note','source'],[23,13,18,20,25,53,13]),
    focus.map(([,name,note]) => ({name,note,source:tracker.source})));
  const stateTab=get('DataCenters_by_state');
  focus.forEach(([code], k) => {
    [...'CDEM'].forEach((c,j) => {
      const national = code === 'US';
      const from = "'DataCenters_by_state'!" + c;
      const formula = national ? 'SUM('+from+'5:'+c+stateTab.rowCount+')' : from+stateRows.get(code);
      const result = national ? [...stateRows.values()].reduce((sum,i)=>sum+stateTab.getCell(c+i).result,0) : stateTab.getCell(c+stateRows.get(code)).result;
      const cell=dc.getCell(k+5,j+2);
      cell.value={formula,result};cell.numFmt=j%2 ? '#,##0.0' : '#,##0';
    });
  });
  const sourceRow=new Map(sources.map((s,i)=>[s.id,i+5]));
  const evidence = ids => jump(ids.join(', '),'Source index','A'+sourceRow.get(ids[0]));
  const details=['README','Data centers','Data centers','Data centers','Battery_plants_DOE','Battery plants','Semiconductor fabs','Source index','Competition','Products','Competitor_by_state','Source index'];
  put('Briefing','A1','ThermGAS | 10-minute research briefing');
  put('Briefing','A2','Slides 1–2: 1:30   •   Slides 3–7: 4:00   •   Slides 8–12: 4:30. Follow a row to its evidence. Detailed research follows the six blue tabs.');
  const brief=get('Briefing');
  for (const [col,title,width] of [['G','Source IDs',25],['H','Supporting detail',19]]) {
    brief.getCell(col+'4').value=title;brief.getCell(col+'4').style=brief.getCell('D4').style;brief.getColumn(col).width=width;
  }
  deck.slides.forEach((s,i)=>{
    if (!s.sources?.length || s.sources.some(id=>!sourceRow.has(id))) throw new Error('Missing briefing source: '+s.id);
    put('Briefing','G'+(i+5),evidence(s.sources));
    put('Briefing','H'+(i+5),jump('Open detail',details[i],i===7?'A'+sourceRow.get('M18'):'A4'));
  });
  brief.autoFilter='A4:H'+brief.rowCount;
  const doe=get('Battery_plants_DOE');
  const battery=get('Battery plants');
  const total=battery.rowCount+2;
  battery.getCell('A'+total).value='Tracked cell plants';
  battery.getCell('B'+total).value={formula:'COUNTIF(Battery_plants_DOE!L5:L'+doe.rowCount+',"Yes")',result:facilities.filter(included).length};
  const cellPlants=facilities.filter(f=>f.type.startsWith('Li-ion'));
  battery.getCell('D'+total).value=`${cellPlants.length} cell-plant records; ${cellPlants.filter(f=>!included(f)).length} verified cancellation excluded.`;
  battery.getCell('E'+total).value=jump('Open all facility records and counting rules','Battery_plants_DOE','L4');
  put('Battery plants','A2','Selected projects and latest reviewed status. The DOE appendix retains the historical status and the inclusion decision for every facility.');
  put('Competition','A1','Competition | battery DMC monitoring');
  put('Semiconductor fabs','A1','Semiconductor fabs | four project groups');
  for(const tab of ['Semiconductor fabs','Battery plants']){
    const ws=get(tab); ws.getColumn('H').hidden=true;
    for (const row of [1,2]) {
      ws.unMergeCells('A'+row+':H'+row);
      ws.mergeCells('A'+row+':G'+row);
    }
    const lastData=tab==='Battery plants'?total-2:ws.rowCount;
    for(let i=5;i<=lastData;i++){
      const ids=ws.getCell('F'+i).text.split(', ');
      ws.getCell('F'+i).value=evidence(ids);
      ws.getCell('G'+i).value={text:'Open '+ids[0],hyperlink:sources[sourceRow.get(ids[0])-5].url};
    }
  }
  const reg=get('Source index');
  put('Source index','A1','Source index | evidence register');
  put('Source index','A2','Link checks record reachability on the checked date. Access dates record research review. Multiple source IDs may cite different findings in the same document.');
  reg.autoFilter='A4:I'+reg.rowCount;
  const nav={'Briefing':['Data centers','Battery plants','Semiconductor fabs','Competition','Source index'],
    'Data centers':['Briefing','DataCenters_by_state','DataCenters_by_county','Tracker records'],
    'Battery plants':['Briefing','Battery_plants_DOE','Located_plants'],
    'Semiconductor fabs':['Briefing','Located_plants'],'Competition':['Briefing','Competitors','Products','Competitor_by_state'],'Source index':['Briefing','README']};
  for(const [tab,targets] of Object.entries(nav)) targets.forEach((t,i)=>{
    const c=get(tab).getCell(3,i+(tab==='Briefing'?2:1));c.value=jump(t.replaceAll('_',' '),t);c.font={color:{argb:'FF1F60C4'},underline:true,size:10};c.alignment={wrapText:true,vertical:'middle'};
  });
  const order=[...Object.keys(nav),'README','DataCenters_by_state','Tracker records','DataCenter_projects','DataCenters_by_county','Battery_plants_DOE','Located_plants','Competitors','Products','Competitor_by_state','Watch_outs','Pharma_NAICS','Pharma_by_state','Pharma_by_county','Pharma_rivals','Plan_30_60_90'];
  order.forEach((name,i)=>{
    const ws=get(name);ws.orderNo=i;ws.properties.tabColor={argb:i<6?'FF1F60C4':'FF8291A3'};
    if(i>=6)return;
    ws.views=[{state:'frozen',ySplit:4,showGridLines:false}];
    ws.getRow(1).height=28;ws.getRow(2).height=36;ws.getRow(3).height=29;ws.getRow(4).height=40;
    ws.eachRow((r,n)=>{
      if(n<5)return;
      let lines=1;
      r.eachCell(c=>{
        if(c.isMerged || ws.getColumn(c.col).hidden || c.text.startsWith('http'))return;
        const width=ws.getColumn(c.col).width || 14;
        lines=Math.max(lines,...c.text.split('\n').map(t=>Math.ceil(t.length/(width*0.82))));
        if(c.hyperlink || c.formula?.startsWith('HYPERLINK(')) c.font={color:{argb:'FF1F60C4'},underline:true,size:10};
        c.alignment={vertical:'top',wrapText:true};
      });
      r.height=Math.max(20,lines*16+4);
    });
  });
  wb.views=[{activeTab:0,firstSheet:0}];
};
