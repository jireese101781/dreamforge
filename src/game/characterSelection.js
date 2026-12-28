// Read the existing equip key; old versions stored the character name as its id.
export function resolveEquippedCharacter(characters,storage=globalThis.localStorage){
  try{
    const equipped=JSON.parse(storage?.getItem("dreamforge_equipped_character")||"null")
    if(!equipped)return null
    const match=characters.find(c=>String(c.id)===String(equipped.id))
    if(match)return match
    if(equipped.id!=null&&String(equipped.id)!==String(equipped.name))return null
    const names=characters.filter(c=>c.name===equipped.name)
    return names.length===1?names[0]:null
  }catch{return null}
}
export function equipCharacter(character,storage=globalThis.localStorage){
  storage.setItem("dreamforge_equipped_character",JSON.stringify({id:character.id,name:character.name}))
  return character.id
}
