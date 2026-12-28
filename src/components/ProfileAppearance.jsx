import ForgeIcon from "./ForgeIcon"
import {BANNER_THEMES,PROFILE_ICON_THEMES,readTheme} from "../theme.js"
export function ProfileBannerArt({theme=readTheme().banner,image=""}){
  const entry=BANNER_THEMES.find(t=>t.id===theme)||BANNER_THEMES[0]
  return <div className="df-banner-art" data-banner={entry.id} aria-hidden="true">{image?<img src={image} alt=""/>:<div className="df-banner-emblem"><ForgeIcon name={entry.icon}/></div>}<div className="df-banner-edge"/></div>
}
export function ProfileBadge({theme=readTheme().profileIcon,image="",className=""}){
  const entry=PROFILE_ICON_THEMES.find(t=>t.id===theme)||PROFILE_ICON_THEMES[0]
  return <span className={"df-profile-badge "+className} data-icon={entry.id} aria-hidden="true"><span>{image?<img src={image} alt=""/>:entry.icon==="moon"?<b>☾</b>:<ForgeIcon name={entry.icon}/>}</span></span>
}
