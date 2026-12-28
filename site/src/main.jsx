import { bootSkillSite } from 'site-kit'
import './fonts.css'
import 'site-kit/tipjar.css'
import './styles/index.css'
import { PAGE_COMPONENTS } from './Pages.jsx'
import PAGES from './pages.json'

bootSkillSite('crawlspace', PAGES, PAGE_COMPONENTS)
