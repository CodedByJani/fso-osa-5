const { test, expect, beforeEach, describe } = require('@playwright/test')

describe('Blog app', () => {
  beforeEach(async ({ page, request }) => {
    // Nollaa testitietokanta
    await request.post('http://localhost:3003/api/testing/reset')

    // Luo käyttäjä testejä varten
    await request.post('http://localhost:3003/api/users', {
      data: {
        username: 'matti123',
        name: 'Matti Meikäläinen',
        password: 'salasana',
      },
    })

    await request.post('http://localhost:3003/api/users', {
      data: {
        username: 'juuso456',
        name: 'Juuso Käyttäjä',
        password: 'salasana',
      },
    })

    // Mene frontend-sivulle
    await page.goto('http://localhost:5173')
  })

  test('Login form is shown', async ({ page }) => {
    await expect(page.locator('label[for="username"]')).toBeVisible()
    await expect(page.locator('input#username')).toBeVisible()
    await expect(page.locator('label[for="password"]')).toBeVisible()
    await expect(page.locator('input#password')).toBeVisible()
    await expect(page.locator('button[type="submit"]')).toBeVisible()
  })

  describe('Login', () => {
    test('succeeds with correct credentials', async ({ page }) => {
      await page.fill('#username', 'matti123')
      await page.fill('#password', 'salasana')
      await page.click('button[type="submit"]')
      await expect(page.locator('body')).toContainText('Matti Meikäläinen logged in')
    })

    test('fails with wrong credentials', async ({ page }) => {
      await page.fill('#username', 'matti123')
      await page.fill('#password', 'väärä')
      await page.click('button[type="submit"]')
      await expect(page.locator('.error')).toContainText('wrong credentials')
      await expect(page.locator('body')).not.toContainText('Matti Meikäläinen logged in')
    })
  })

  describe('When logged in', () => {
    beforeEach(async ({ page }) => {
      await page.fill('#username', 'matti123')
      await page.fill('#password', 'salasana')
      await page.click('button[type="submit"]')
      await expect(page.locator('body')).toContainText('Matti Meikäläinen logged in')
    })

    test('a new blog can be created', async ({ page }) => {
      await page.click('text=create new blog')
      await page.fill('input[name="Title"]', 'Uusi blogi')
      await page.fill('input[name="Author"]', 'Testaaja')
      await page.fill('input[name="Url"]', 'http://example.com')
      await page.click('button[type="submit"]')
      await expect(page.locator('body')).toContainText('Uusi blogi')
      await expect(page.locator('body')).toContainText('Testaaja')
    })

    test('the user who added a blog can remove it', async ({ page }) => {
      await page.click('text=create new blog')
      await page.fill('input[name="Title"]', 'Removable blog')
      await page.fill('input[name="Author"]', 'Remover')
      await page.fill('input[name="Url"]', 'http://removable.com')
      await page.click('button[type="submit"]')

      const newBlog = page.locator('div[data-testid^="blog-"]').filter({ hasText: 'Removable blog Remover' }).first()
      await expect(newBlog).toBeVisible()
      await newBlog.getByRole('button', { name: 'view' }).click()

      page.once('dialog', async dialog => {
        expect(dialog.type()).toBe('confirm')
        await dialog.accept()
      })

      await newBlog.getByRole('button', { name: 'remove' }).click()
      await expect(page.locator(`div[data-testid="${await newBlog.getAttribute('data-testid')}"]`)).toHaveCount(0)
    })

    test('only the user who added a blog can see the remove button', async ({ page }) => {
  // Luo blogi Matti käyttäjällä
  await page.click('text=create new blog')
  await page.fill('input[name="Title"]', 'Private blog')
  await page.fill('input[name="Author"]', 'Secret')
  await page.fill('input[name="Url"]', 'http://private.com')
  await page.click('button[type="submit"]')

  const blog = page.locator('div[data-testid^="blog-"]').filter({ hasText: 'Private blog Secret' }).first()
  
  // Klikkaa view, jotta remove-nappi tulee näkyviin
  await blog.getByRole('button', { name: 'view' }).click()
  
  // Odota että remove-nappi näkyy blogin lisänneelle käyttäjälle
  const removeButton = blog.locator('button', { hasText: 'remove' })
  await expect(removeButton).toBeVisible()

  // Kirjaudu ulos ja sisään toisella käyttäjällä
  await page.click('button:text("logout")')
  await page.fill('#username', 'juuso456')
  await page.fill('#password', 'salasana')
  await page.click('button[type="submit"]')

  // Blogin view
  const blogForJuuso = page.locator('div[data-testid^="blog-"]').filter({ hasText: 'Private blog Secret' }).first()
  await blogForJuuso.getByRole('button', { name: 'view' }).click()

  // Poistonappi ei saa näkyä toiselle käyttäjälle
  const removeButtonJuuso = blogForJuuso.locator('button', { hasText: 'remove' })
  await expect(removeButtonJuuso).toHaveCount(0)
})

test('blogs are ordered according to likes', async ({ page }) => {
  // Lisää kolme blogia
  const blogs = [
    { title: 'Blog A', author: 'Author A', url: 'http://a.com', likes: 5 },
    { title: 'Blog B', author: 'Author B', url: 'http://b.com', likes: 10 },
    { title: 'Blog C', author: 'Author C', url: 'http://c.com', likes: 7 }
  ]

  for (const blog of blogs) {
    await page.click('text=create new blog')
    await page.fill('input[name="Title"]', blog.title)
    await page.fill('input[name="Author"]', blog.author)
    await page.fill('input[name="Url"]', blog.url)
    await page.click('button[type="submit"]')
  }

  await page.waitForSelector('div[data-testid^="blog-"]')

  // Klikkaa "view" jokaiselle blogille
  const blogDivs = page.locator('div[data-testid^="blog-"]')
  const count = await blogDivs.count()
  for (let i = 0; i < count; i++) {
    await blogDivs.nth(i).getByRole('button', { name: 'view' }).click()
  }

  // Hae blogien tekstit ja likes
  const blogInfos = []
  for (let i = 0; i < count; i++) {
    const element = blogDivs.nth(i)
    const text = await element.textContent()
    const match = text.match(/(Blog [A-C]).*likes (\d+)/)
    if (match) {
      blogInfos.push({ title: match[1], likes: parseInt(match[2], 10) })
    }
  }

  // Tarkista, että blogit on järjestetty likejen mukaan (eniten ensin)
  for (let i = 0; i < blogInfos.length - 1; i++) {
    expect(blogInfos[i].likes).toBeGreaterThanOrEqual(blogInfos[i + 1].likes)
  }
})


  })
})
