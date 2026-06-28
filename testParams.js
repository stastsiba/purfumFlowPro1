const KREMCHIK_PROXY = 'https://corsproxy.io/?';
const shopUrl = 'https://kremchik.ua/customshop-16413/';
const proxyUrl = KREMCHIK_PROXY + encodeURIComponent(shopUrl);

fetch(proxyUrl).then(r => r.text()).then(html => {
    console.log('HTML length:', html.length);
    const links = html.match(/<a[^>]*href=\"[^\"]*\/item-\d+\/[^\"]*\"[^>]*>/g);
    console.log('Product links found:', links ? links.length : 0);
    
    // Test the specific DOM parsing logic
    const { JSDOM } = require("jsdom");
    const dom = new JSDOM(html);
    const doc = dom.window.document;
    
    const elements = doc.querySelectorAll('a[href*="/item-"]');
    console.log('DOM elements found:', elements.length);
    
    if (elements.length > 0) {
        let row = elements[0].closest('tr, .shop_row, li, .item_row, details') || elements[0].parentElement?.parentElement;
        console.log('Row text:', row ? row.textContent.substring(0, 100) : 'no row parent');
    }
}).catch(console.error);
