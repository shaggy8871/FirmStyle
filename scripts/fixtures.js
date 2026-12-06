import {statement, regions} from './examples.js';
const us = regions.find(([locale]) => locale === 'en-US');
for(const name of ['monthly','extra-row','border','missing-month','text-amount','pennies','bold','ambiguous','cropped','two-pages']) {
  const {wb} = statement(us,name);
  await wb.xlsx.writeFile(new URL('../fixtures/'+name+'.xlsx',import.meta.url).pathname);
}
