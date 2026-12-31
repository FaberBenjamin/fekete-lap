import { createRoot } from 'react-dom/client';
import Phone from './Phone.jsx';
import Tv from './Tv.jsx';
import './styles.css';

// The TV page is <site>/tv/ (tv/index.html), everything else is the phone page.
const isTv = /\/tv\/?(index\.html)?$/.test(location.pathname);
document.documentElement.classList.toggle('is-tv', isTv);
createRoot(document.getElementById('root')).render(isTv ? <Tv /> : <Phone />);
