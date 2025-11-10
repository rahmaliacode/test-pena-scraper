/**
 * Contoh penggunaan API eBay Scraper
 * 
 * URL: https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1
 */

// Contoh 1: Menggunakan fetch (JavaScript)
async function scrapeWithFetch() {
  const url = 'https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1';
  
  try {
    const response = await fetch('http://localhost:3000/scrape', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: url })
    });

    const data = await response.json();
    console.log('Total products:', data.totalProducts);
    console.log('Products:', data.products);
  } catch (error) {
    console.error('Error:', error);
  }
}

// Contoh 2: Menggunakan GET request
async function scrapeWithGet() {
  const url = encodeURIComponent('https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1');
  
  try {
    const response = await fetch(`http://localhost:3000/scrape?url=${url}`);
    const data = await response.json();
    console.log('Total products:', data.totalProducts);
    console.log('Products:', data.products);
  } catch (error) {
    console.error('Error:', error);
  }
}

// Contoh 3: Menggunakan axios
import axios from 'axios';

async function scrapeWithAxios() {
  const url = 'https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1';
  
  try {
    const response = await axios.post('http://localhost:3000/scrape', {
      url: url
    });
    
    console.log('Total products:', response.data.totalProducts);
    console.log('Products:', response.data.products);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

// Jalankan salah satu contoh
// scrapeWithFetch();
