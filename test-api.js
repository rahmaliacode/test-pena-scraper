import axios from 'axios';

const API_URL = 'http://localhost:3000';

async function testAPI() {
  console.log('🧪 Testing eBay Product Scraper API\n');
  
  // Test 1: Health check
  console.log('1. Testing health endpoint...');
  try {
    const healthResponse = await axios.get(`${API_URL}/health`);
    console.log('✅ Health check:', healthResponse.data);
  } catch (error) {
    console.error('❌ Health check failed:', error.message);
    return;
  }
  
  // Test 2: Scrape with POST
  console.log('\n2. Testing scrape endpoint (POST)...');
  const testUrl = 'https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1';
  
  try {
    console.log(`   URL: ${testUrl}`);
    console.log('   Scraping... (this may take a while)');
    
    const scrapeResponse = await axios.post(`${API_URL}/scrape`, {
      url: testUrl
    }, {
      timeout: 300000 // 5 minutes timeout
    });
    
    console.log('✅ Scrape successful!');
    console.log(`   Total products: ${scrapeResponse.data.totalProducts}`);
    console.log('\n   First 3 products:');
    scrapeResponse.data.products.slice(0, 3).forEach((product, index) => {
      console.log(`   ${index + 1}. ${product.name}`);
      console.log(`      Price: ${product.price}`);
      console.log(`      URL: ${product.url}`);
      console.log(`      Description: ${product.description.substring(0, 100)}...`);
      console.log('');
    });
  } catch (error) {
    console.error('❌ Scrape failed:', error.response?.data || error.message);
  }
  
  // Test 3: Scrape with GET
  console.log('\n3. Testing scrape endpoint (GET)...');
  try {
    const getResponse = await axios.get(`${API_URL}/scrape`, {
      params: { url: testUrl },
      timeout: 300000
    });
    console.log('✅ GET scrape successful!');
    console.log(`   Total products: ${getResponse.data.totalProducts}`);
  } catch (error) {
    console.error('❌ GET scrape failed:', error.response?.data || error.message);
  }
}

testAPI();
