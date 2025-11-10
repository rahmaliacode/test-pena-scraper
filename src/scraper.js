import puppeteer from 'puppeteer';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

/**
 * Extract product data from page using DOM parsing (fallback method)
 */
async function extractProductDataFromDOM(page) {
  try {
    const productData = await page.evaluate(() => {
      // Extract product name
      const nameSelectors = [
        'h1[id="x-item-title-label"]',
        'h1[class*="item-title"]',
        'h1.vi-title',
        'h1[data-testid="item-title"]',
        '.x-item-title-label h1',
        'h1'
      ];
      
      let name = '-';
      for (const selector of nameSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          name = element.textContent.trim();
          break;
        }
      }
      
      // Extract price
      const priceSelectors = [
        '[id="prcIsum"]',
        '.notranslate[id*="price"]',
        '[class*="price"]',
        '[data-testid="item-price"]',
        '.u-flL.condText'
      ];
      
      let price = '-';
      for (const selector of priceSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          price = element.textContent.trim();
          break;
        }
      }
      
      // Extract description
      const descSelectors = [
        '[id="viTabs_0_is"]',
        '[class*="description"]',
        '[data-testid="item-description"]',
        '#viTabs_0_is'
      ];
      
      let description = '-';
      for (const selector of descSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          description = element.textContent.trim().substring(0, 500);
          break;
        }
      }
      
      return { name, price, description };
    });
    
    return productData;
  } catch (error) {
    console.error('Error extracting product data from DOM:', error.message);
    return {
      name: '-',
      price: '-',
      description: '-'
    };
  }
}

/**
 * Extract product data using Deepseek AI
 */
async function extractProductDataWithAI(htmlContent, pageUrl) {
  if (!DEEPSEEK_API_KEY) {
    console.warn('⚠️ DEEPSEEK_API_KEY is not set, will use DOM parsing fallback');
    return null;
  }

  const prompt = `Extract the following information from this eBay product page HTML content. Return ONLY a valid JSON object with these exact keys:
{
  "name": "product name or '-' if not found",
  "price": "product price (just the number and currency symbol, e.g., '$25.99' or '£30.50') or '-' if not found",
  "description": "product description from the seller or '-' if not found"
}

URL: ${pageUrl}

HTML Content (limited to 50000 characters):
${htmlContent.substring(0, 50000)}

Important:
- Return ONLY the JSON object, no additional text
- If any field is missing, use '-' as the value
- For price, extract the actual price shown to buyers
- For description, extract the seller's product description text`;

  try {
    const response = await axios.post(
      DEEPSEEK_API_URL,
      {
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: 'You are a JSON extraction expert. Always return valid JSON only, no additional text.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 2000
      },
      {
        headers: {
          'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const aiResponse = response.data.choices[0].message.content.trim();
    
    // Try to extract JSON from the response (in case AI adds extra text)
    let jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const extractedData = JSON.parse(jsonMatch[0]);
      
      // Ensure all required fields exist
      return {
        name: extractedData.name || '-',
        price: extractedData.price || '-',
        description: extractedData.description || '-'
      };
    }

    // Fallback: try parsing the whole response
    return JSON.parse(aiResponse);
  } catch (error) {
    console.error('AI extraction error:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Status Text:', error.response.statusText);
      console.error('Response Data:', error.response.data);
      
      // Handle specific error codes
      if (error.response.status === 402) {
        console.error('❌ Payment Required: Your Deepseek API key may not have sufficient credits or the account needs payment.');
      } else if (error.response.status === 401) {
        console.error('❌ Unauthorized: Please check your DEEPSEEK_API_KEY in the .env file.');
      } else if (error.response.status === 429) {
        console.error('❌ Rate Limit: Too many requests. Please wait before trying again.');
      }
    }
    // Return default values if AI fails
    return {
      name: '-',
      price: '-',
      description: '-'
    };
  }
}

/**
 * Scrape product details from a product detail page
 */
async function scrapeProductDetail(browser, productUrl) {
  let productPage = null;
  try {
    console.log(`  Scraping product detail: ${productUrl}`);
    
    // Create a new page for each product to avoid frame detachment issues
    // Set a longer timeout for page creation
    productPage = await browser.newPage();
    productPage.setDefaultTimeout(60000); // 60 second timeout
    productPage.setDefaultNavigationTimeout(60000); // 60 second navigation timeout
    await productPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    
    // Navigate with frame detachment error handling
    let navRetries = 3;
    let navSuccess = false;
    
    while (!navSuccess && navRetries > 0) {
        try {
          // Wait before navigation to ensure browser is ready
          if (navRetries < 3) {
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
          
          // Use 'domcontentloaded' first, then wait for network to be idle
          // This is more reliable than 'networkidle2' alone
          await productPage.goto(productUrl, { 
            waitUntil: 'domcontentloaded',
      timeout: 30000 
    });

          // Wait for network to be idle (just wait, don't use waitForLoadState as it's Playwright, not Puppeteer)
          await productPage.waitForTimeout(5000);

          // Wait for page to be fully ready
          await productPage.waitForTimeout(3000);
          
          // Wait for body element to ensure page is ready
          try {
            await productPage.waitForSelector('body', { timeout: 10000 });
          } catch (e) {
            // If body selector fails, just wait more
            await productPage.waitForTimeout(3000);
          }
          
          // Additional wait to ensure main frame is ready
          await productPage.waitForTimeout(3000);
          
          // Don't check mainFrame() as it can cause "too early" error
          // Just wait and assume success after all the waits
          navSuccess = true;
        } catch (navError) {
          navRetries--;
          
          // If navigation fails, try with a different wait strategy
          if (navError.message.includes('frame was detached') || navError.message.includes('Target closed') || navError.message.includes('too early') || navError.message.includes('Navigation timeout')) {
            console.log(`Product navigation error (${navRetries} retries left): ${navError.message}`);
            
            if (navRetries > 0) {
              // Close and recreate the page
              if (!productPage.isClosed()) {
                try {
                  await productPage.close();
                } catch (closeError) {
                  // Ignore close errors
                }
              }
              
              // Wait before recreating
              await new Promise(resolve => setTimeout(resolve, 3000));
              
              // Create a fresh page
              productPage = await browser.newPage();
              await productPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
              
              // Wait a bit more before retrying
              await new Promise(resolve => setTimeout(resolve, 2000));
            } else {
              throw navError;
            }
          } else {
            throw navError;
          }
        }
      }

    // Wait for the main frame to be ready
    try {
      await productPage.waitForSelector('body', { timeout: 10000 });
    } catch (selectorError) {
      // If body selector fails, just wait a bit more
      await productPage.waitForTimeout(2000);
    }
    
    // Check if page is still attached
    if (productPage.isClosed()) {
      throw new Error('Page was closed during navigation');
    }
    
    // Additional wait to ensure page is fully loaded
    await productPage.waitForTimeout(2000);

    // Get the page HTML with retry logic and frame detachment handling
    let htmlContent;
    let retries = 3;
    while (retries > 0) {
      try {
        // Check if page is still attached before getting content
        if (productPage.isClosed()) {
          throw new Error('Page was closed');
        }
        
        // Wait for page to be stable - give it plenty of time
        await productPage.waitForTimeout(3000);
        
        // Wait a bit more to ensure content is fully loaded
        await productPage.waitForTimeout(2000);
        
        // Get content - wrap in try-catch to handle "too early" errors
        try {
          htmlContent = await productPage.content();
        } catch (contentError) {
          if (contentError.message.includes('too early')) {
            // Wait more and try again
            await productPage.waitForTimeout(3000);
            htmlContent = await productPage.content();
          } else {
            throw contentError;
          }
        }
        break;
      } catch (error) {
        retries--;
        if (error.message.includes('frame was detached') || error.message.includes('Target closed') || error.message.includes('too early') || error.message.includes('not available')) {
          // If frame was detached, try to reload the page
          if (retries > 0) {
            try {
              await productPage.waitForTimeout(2000);
              await productPage.goto(productUrl, { 
                waitUntil: 'load',
                timeout: 30000 
              });
              await productPage.waitForTimeout(3000);
            } catch (reloadError) {
              if (retries === 0) throw error;
            }
          } else {
            throw error;
          }
        } else if (retries === 0) {
          throw error;
        } else {
          await productPage.waitForTimeout(2000);
        }
      }
    }
    
    // Use AI to extract product data, with DOM parsing fallback
    let productData = await extractProductDataWithAI(htmlContent, productUrl);
    
    // If AI extraction failed or returned null, use DOM parsing fallback
    if (!productData || (productData.name === '-' && productData.price === '-' && productData.description === '-')) {
      console.log('  AI extraction failed or returned no results, using DOM parsing fallback...');
      productData = await extractProductDataFromDOM(productPage);
    }
    
    return productData;
  } catch (error) {
    console.error(`Error scraping product detail ${productUrl}:`, error.message);
    return {
      name: '-',
      price: '-',
      description: '-'
    };
  } finally {
    // Always close the product page
    if (productPage && !productPage.isClosed()) {
      try {
        await productPage.close();
      } catch (error) {
        // Ignore errors when closing
      }
    }
  }
}

/**
 * Extract product links from listing page using DOM parsing (fallback method)
 */
async function extractProductLinksFromDOM(page) {
  try {
    // Extract product links using CSS selectors
    const productLinks = await page.evaluate(() => {
      const links = [];
      // Common eBay selectors for product listings
      const selectors = [
        'a[href*="/itm/"]',
        '.s-item__link',
        '.srp-results .s-item a',
        '[data-testid="item-link"]'
      ];
      
      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        if (elements.length > 0) {
          elements.forEach(el => {
            const href = el.getAttribute('href');
            if (href && href.includes('/itm/')) {
              // Convert relative URLs to absolute
              const fullUrl = href.startsWith('http') ? href : `https://www.ebay.com${href}`;
              if (!links.includes(fullUrl)) {
                links.push(fullUrl);
              }
            }
          });
          break; // Use first selector that works
        }
      }
      
      return links;
    });
    
    return productLinks;
  } catch (error) {
    console.error('Error extracting links from DOM:', error.message);
    return [];
  }
}

/**
 * Extract product links from listing page using AI
 */
async function extractProductLinksWithAI(htmlContent, pageUrl) {
  if (!DEEPSEEK_API_KEY) {
    console.warn('⚠️ DEEPSEEK_API_KEY is not set, will use DOM parsing fallback');
    return [];
  }

  const prompt = `Extract all product listing links from this eBay search results page HTML. 
Return ONLY a valid JSON array of product URLs. Each URL should be a complete eBay product link.

URL: ${pageUrl}

HTML Content:
${htmlContent.substring(0, 50000)}

Important:
- Return ONLY a JSON array of URLs, no additional text
- Format: ["https://www.ebay.com/itm/...", "https://www.ebay.com/itm/...", ...]
- Only include actual product listing URLs (usually containing /itm/)
- Exclude pagination links, category links, etc.`;

  try {
    const response = await axios.post(
      DEEPSEEK_API_URL,
      {
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: 'You are a URL extraction expert. Always return valid JSON array only, no additional text.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 4000
      },
      {
        headers: {
          'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const aiResponse = response.data.choices[0].message.content.trim();
    
    // Try to extract JSON array from the response
    let jsonMatch = aiResponse.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }

    // Fallback: try parsing the whole response
    return JSON.parse(aiResponse);
  } catch (error) {
    console.error('AI link extraction error:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Status Text:', error.response.statusText);
      console.error('Response Data:', error.response.data);
      
      // Handle specific error codes
      if (error.response.status === 402) {
        console.error('❌ Payment Required: Your Deepseek API key may not have sufficient credits or the account needs payment.');
        console.error('⚠️ Falling back to DOM parsing method...');
      } else if (error.response.status === 401) {
        console.error('❌ Unauthorized: Please check your DEEPSEEK_API_KEY in the .env file.');
        console.error('⚠️ Falling back to DOM parsing method...');
      } else if (error.response.status === 429) {
        console.error('❌ Rate Limit: Too many requests. Please wait before trying again.');
        console.error('⚠️ Falling back to DOM parsing method...');
      }
    }
    // Return empty array to trigger fallback
    return [];
  }
}

/**
 * Check if there's a next page
 */
async function hasNextPage(page) {
  try {
    // Check if page is still attached
    if (page.isClosed()) {
      return false;
    }
    
    // Wait a bit to ensure page is stable and main frame is ready
    await page.waitForTimeout(2000);
    
    // Wait for body to be ready before accessing elements
    try {
      await page.waitForSelector('body', { timeout: 5000 });
    } catch (selectorError) {
      // If body selector fails, just wait a bit more
      await page.waitForTimeout(2000);
    }
    
    // Try to find the next button, but don't fail if there's an error
  try {
    const nextButton = await page.$('a[aria-label="Go to next search page"]');
    return nextButton !== null;
    } catch (queryError) {
      // If query fails (e.g., "too early" error), return false
      if (queryError.message.includes('too early') || queryError.message.includes('frame was detached')) {
        return false;
      }
      throw queryError;
    }
  } catch (error) {
    console.error('Error checking for next page:', error.message);
    return false;
  }
}

/**
 * Navigate to next page
 */
async function goToNextPage(page, currentUrl) {
  try {
    // Check if page is still attached
    if (page.isClosed()) {
      console.error('Page is closed, cannot navigate');
      return null;
    }
    
    // Extract page number from URL
    const urlObj = new URL(currentUrl);
    const currentPage = parseInt(urlObj.searchParams.get('_pgn') || '1');
    const nextPage = currentPage + 1;
    
    // Update URL with next page number
    urlObj.searchParams.set('_pgn', nextPage.toString());
    const nextUrl = urlObj.toString();
    
    console.log(`Moving to page ${nextPage}...`);
    
    // Navigate with better error handling
    await page.goto(nextUrl, { 
      waitUntil: 'domcontentloaded', 
      timeout: 30000 
    });
    
    // Wait for page to stabilize
    await page.waitForTimeout(2000);
    
    // Verify page is still attached after navigation
    if (page.isClosed()) {
      console.error('Page was closed after navigation');
      return null;
    }
    
    return nextUrl;
  } catch (error) {
    console.error('Error navigating to next page:', error.message);
    return null;
  }
}

/**
 * Main scraping function
 */
export async function scrapeEbayProducts(startUrl) {
  let browser;
  let page;
  
  try {
    browser = await puppeteer.launch({
    headless: true,
      protocolTimeout: 300000, // Increase protocol timeout to 5 minutes
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--disable-blink-features=AutomationControlled'
      ]
    });

    // Wait a bit for browser to be ready
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    page = await browser.newPage();
    
    // Set longer timeouts for the page
    page.setDefaultTimeout(120000); // 2 minutes
    page.setDefaultNavigationTimeout(120000); // 2 minutes
  
  // Set user agent to avoid detection
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  } catch (browserError) {
    console.error('Error launching browser:', browserError.message);
    throw new Error(`Failed to launch browser: ${browserError.message}`);
  }
  
  const allProducts = [];
  let currentUrl = startUrl;
  let pageNumber = 1;
  const maxPages = 100; // Safety limit

  try {
    while (pageNumber <= maxPages) {
      console.log(`\n📄 Scraping page ${pageNumber}...`);
      console.log(`URL: ${currentUrl}`);

      // Navigate to the page with better error handling
      try {
        // Check if page is still attached
        if (page.isClosed()) {
          // Create a new page if the old one was closed
          page = await browser.newPage();
          await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        }
        
        // Navigate with frame detachment error handling
        let navigationSuccess = false;
        let navAttempts = 0;
        const maxNavAttempts = 3;
        
        while (!navigationSuccess && navAttempts < maxNavAttempts) {
          try {
            navAttempts++;
            
            // Wait a bit before navigation to ensure browser is ready
            if (navAttempts > 1) {
              await new Promise(resolve => setTimeout(resolve, 2000));
            }
            
            // Wait before navigation to ensure browser is ready
            if (navAttempts > 1) {
              await new Promise(resolve => setTimeout(resolve, 2000));
            }
            
            // Use 'domcontentloaded' first, then wait for network to be idle
      await page.goto(currentUrl, { 
              waitUntil: 'domcontentloaded',
        timeout: 30000 
      });

            // Wait for network to be idle
            await page.waitForTimeout(5000);

            // Wait for page to be fully ready
            await page.waitForTimeout(3000);
            
            // Wait for body element to ensure page is ready
            try {
              await page.waitForSelector('body', { timeout: 10000 });
            } catch (e) {
              // If body selector fails, just wait more
              await page.waitForTimeout(3000);
            }
            
            // Additional wait to ensure main frame is ready
            await page.waitForTimeout(3000);
            
            // Don't check mainFrame() as it can cause "too early" error
            // Just wait and assume success after all the waits
            navigationSuccess = true;
          } catch (navError) {
            // If navigation fails, try with a different wait strategy
            if (navError.message.includes('frame was detached') || navError.message.includes('Target closed') || navError.message.includes('too early') || navError.message.includes('Navigation timeout')) {
              console.log(`Navigation error (attempt ${navAttempts}/${maxNavAttempts}): ${navError.message}`);
              
              if (navAttempts < maxNavAttempts) {
                // Close and recreate the page
                if (!page.isClosed()) {
                  try {
                    await page.close();
                  } catch (closeError) {
                    // Ignore close errors
                  }
                }
                
                // Wait before recreating
                await new Promise(resolve => setTimeout(resolve, 3000));
                
                // Create a fresh page
                page = await browser.newPage();
                await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
                
                // Wait a bit more before retrying
                await new Promise(resolve => setTimeout(resolve, 2000));
              } else {
                // If all attempts failed, throw error
                throw new Error(`Failed to navigate to page after ${maxNavAttempts} attempts: ${navError.message}`);
              }
            } else {
              throw navError;
            }
          }
        }

        // Wait for the main frame to be ready
        try {
          await page.waitForSelector('body', { timeout: 10000 });
        } catch (selectorError) {
          // If body selector fails, just wait a bit more
          await page.waitForTimeout(2000);
        }
        
        // Verify page is still attached after navigation
        if (page.isClosed()) {
          throw new Error('Page was closed after navigation');
        }
        
        // Additional wait to ensure page is fully loaded
        await page.waitForTimeout(2000);
      } catch (error) {
        console.error(`Error navigating to page ${pageNumber}:`, error.message);
        // Try to recover by creating a new page
        try {
          if (page && !page.isClosed()) {
            await page.close();
          }
          page = await browser.newPage();
          await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
          await page.goto(currentUrl, { 
            waitUntil: 'domcontentloaded',
            timeout: 30000 
          });
          await page.waitForTimeout(3000);
        } catch (recoverError) {
          // If recovery also fails, try one more time with a fresh browser
          console.error('Recovery attempt failed, trying with fresh browser...');
          try {
            if (browser) {
              await browser.close();
            }
            browser = await puppeteer.launch({
              headless: true,
              protocolTimeout: 300000,
              args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu'
              ]
            });
            await new Promise(resolve => setTimeout(resolve, 3000));
            page = await browser.newPage();
            page.setDefaultTimeout(120000);
            page.setDefaultNavigationTimeout(120000);
            await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
            await page.goto(currentUrl, { 
              waitUntil: 'domcontentloaded',
              timeout: 120000 
            });
            await page.waitForTimeout(3000);
          } catch (finalError) {
            throw new Error(`Failed to navigate to page after all attempts: ${error.message}`);
          }
        }
      }

      // Get page HTML with error handling and frame detachment recovery
      let htmlContent;
      let contentRetries = 3;
      while (contentRetries > 0) {
        try {
          // Check if page is still attached before getting content
          if (page.isClosed()) {
            throw new Error('Page was closed');
          }
          
          // Wait a bit to ensure page is stable - give it plenty of time
      await page.waitForTimeout(3000);

          // Wait a bit more to ensure content is fully loaded
          await page.waitForTimeout(2000);
          
          // Get content - wrap in try-catch to handle "too early" errors
          try {
            htmlContent = await page.content();
          } catch (contentError) {
            if (contentError.message.includes('too early')) {
              // Wait more and try again
              await page.waitForTimeout(3000);
              htmlContent = await page.content();
            } else {
              throw contentError;
            }
          }
          break;
        } catch (error) {
          contentRetries--;
          
          // Handle frame detachment errors specifically
          if (error.message.includes('frame was detached') || error.message.includes('Target closed') || error.message.includes('too early') || error.message.includes('not available')) {
            console.error(`Frame/content error (${contentRetries} retries left):`, error.message);
            
            if (contentRetries > 0) {
              // Try to reload the page
              try {
                // Create a new page if the old one is closed
                if (page.isClosed()) {
                  page = await browser.newPage();
                  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
                }
                
                await page.goto(currentUrl, { 
                  waitUntil: 'load',
                  timeout: 30000 
                });
                await page.waitForTimeout(3000);
              } catch (reloadError) {
                if (contentRetries === 0) {
                  throw new Error(`Failed to get page content after retries: ${error.message}`);
                }
              }
            } else {
              throw new Error(`Failed to get page content: ${error.message}`);
            }
          } else if (contentRetries === 0) {
            throw new Error(`Failed to get page content: ${error.message}`);
          } else {
            await page.waitForTimeout(2000);
          }
        }
      }

      // Extract product links using AI, with DOM parsing fallback
      console.log('  Extracting product links...');
      let productLinks = await extractProductLinksWithAI(htmlContent, currentUrl);
      
      // If AI extraction failed or returned empty, use DOM parsing fallback
      if (!productLinks || productLinks.length === 0) {
        console.log('  AI extraction failed or returned no results, using DOM parsing fallback...');
        productLinks = await extractProductLinksFromDOM(page);
      }
      
      console.log(`  Found ${productLinks.length} products on page ${pageNumber}`);

      // Remove duplicates
      const uniqueLinks = [...new Set(productLinks)];

      // Scrape each product using a new page for each to avoid frame detachment
      // Limit to first 3 products for faster testing
      const maxProductsPerPage = 3;
      const productsToScrape = uniqueLinks.slice(0, maxProductsPerPage);
      
      console.log(`  Scraping ${productsToScrape.length} products (limited to ${maxProductsPerPage} per page for faster testing)...`);
      
      for (let i = 0; i < productsToScrape.length; i++) {
        const productUrl = productsToScrape[i];
        console.log(`  [${i + 1}/${productsToScrape.length}] Processing product...`);
        
        try {
          const productData = await scrapeProductDetail(browser, productUrl);
        
        // Add product URL to the data
        productData.url = productUrl;
        
        allProducts.push(productData);
        } catch (error) {
          console.error(`Error processing product ${i + 1}:`, error.message);
          // Continue with next product even if one fails
          allProducts.push({
            name: '-',
            price: '-',
            description: '-',
            url: productUrl
          });
        }
        
        // Small delay between requests
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      
      if (uniqueLinks.length > maxProductsPerPage) {
        console.log(`  ⚠️ Limited scraping to first ${maxProductsPerPage} products. Total products found: ${uniqueLinks.length}`);
      }

      // Check if there's a next page
      const hasNext = await hasNextPage(page);
      
      if (!hasNext) {
        console.log('\n✅ No more pages found. Scraping complete!');
        break;
      }

      // Go to next page
      const nextUrl = await goToNextPage(page, currentUrl);
      if (!nextUrl) {
        console.log('\n⚠️ Could not navigate to next page. Stopping.');
        break;
      }

      currentUrl = nextUrl;
      pageNumber++;
    }

  } catch (error) {
    console.error('Error during scraping:', error);
    // Don't throw error if we have some products - return partial results
    if (allProducts.length > 0) {
      console.log(`⚠️ Scraping encountered errors but returning ${allProducts.length} products found so far...`);
      return allProducts;
    }
    throw error;
  } finally {
    // Ensure browser is closed properly
    try {
      if (browser) {
        const pages = await browser.pages();
        for (const p of pages) {
          if (!p.isClosed()) {
            try {
              await p.close();
            } catch (closeError) {
              // Ignore close errors
            }
          }
        }
    await browser.close();
      }
    } catch (closeError) {
      console.error('Error closing browser:', closeError.message);
    }
  }

  console.log(`\n✅ Scraping complete! Total products: ${allProducts.length}`);
  return allProducts;
}
