# WordPress Elementor Publisher (WPEP)

WPEP is a developer-first CLI tool that allows you to build Elementor websites locally using raw HTML and CSS. You can design your site in your favorite code editor with LiveReload, and then instantly publish it to WordPress as fully-editable Elementor pages.

---

## 🛠️ Installation & Setup

### 1. Enable the CLI Globally
To use the `wpep` command from any folder on your computer, add the alias to your bash profile (if you haven't already):
```bash
echo 'alias wpep="node ~/wp-elementor-publisher/bin/cli.js"' >> ~/.bashrc
source ~/.bashrc
```

### 2. Install the WordPress Bridge Plugin
WPEP communicates securely with your WordPress site using a small custom plugin.
1. Navigate to the `wp-plugin` folder inside this repository: `~/wp-elementor-publisher/wp-plugin/`.
2. Zip the `wp-elementor-bridge` folder.
3. On your WordPress admin dashboard, go to **Plugins → Add New → Upload Plugin**.
4. Upload the zip file and click **Activate**.

*(Note: Your WordPress site must have Elementor installed and activated!)*

### 3. Connect the CLI to WordPress
Run the login command in your terminal. This securely stores your credentials in `~/.config/wpep/credentials.json`.
```bash
wpep login
```
You will be prompted for:
- **Site URL:** e.g., `https://your-site.com`
- **Username:** Your WordPress username
- **Application Password:** Generate this in your WordPress dashboard under **Users → Profile → Application Passwords**. (Do NOT use your normal WP login password).

---

## 🚀 Building a Website

### Step 1: Create a New Project
Run the `init` command anywhere on your computer to create a fresh project scaffold:
```bash
wpep init my-awesome-site
cd my-awesome-site
```
This generates a folder with:
- `pages/` - Your HTML files (index.html, about.html)
- `styles/` - Your CSS files (main.css)
- `assets/` - Your images and videos
- `site.config.json` - Configuration and WordPress routing

### Step 2: Start Local Development
Start the local LiveReload server:
```bash
wpep dev
```
Open `http://localhost:3456` in your browser. Every time you save an HTML or CSS file, the browser will automatically refresh!

### Step 3: Write HTML & CSS
WPEP supports the most common HTML and CSS features and maps them directly to Elementor Widgets (Headings, Text, Images, Buttons, Videos, Dividers).

**Supported CSS Properties:**
- `color`, `background-color`
- `font-size`, `font-weight`, `text-align`
- `padding`, `margin` (including shorthands)
- `border`, `border-radius`
- `width`, `max-width`

**Important Note on Unsupported CSS:**
Elementor relies on Flexbox/Containers for layout. V1 of WPEP **does not support** CSS Grid, `calc()`, animations, or `position: absolute`. If you use them, `wpep build` will warn you to use standard `<div>` containers or Elementor's settings.

### Step 4: Publish to WordPress!
When your site is ready, publish it directly from your terminal:
```bash
wpep publish
```
The CLI will:
1. Parse your HTML/CSS into an Elementor JSON structure.
2. Automatically upload your local images to the WordPress Media Library.
3. Create (or update) the pages on your live site.
4. Sync your navigation menu (configured in `site.config.json`).

*To test your configuration before publishing, run: `wpep config --test`*
*To preview what will be published without actually modifying WordPress, run: `wpep publish --dry-run`*

---

## 📁 The `site.config.json` File
Every project has a `site.config.json` file. This tells WPEP how to map your local HTML files to WordPress pages.

```json
{
  "site": {
    "name": "My Awesome Site",
    "url": "http://localhost:3456"
  },
  "wordpress": {
    "profile": "default"
  },
  "pages": {
    "index.html": {
      "title": "Home",
      "slug": "home"
    },
    "about.html": {
      "title": "About Us",
      "slug": "about"
    }
  },
  "menu": {
    "name": "Main Menu",
    "items": [
      { "title": "Home", "page": "index.html" },
      { "title": "About", "page": "about.html" },
      { "title": "External Link", "url": "https://google.com" }
    ]
  }
}
```
