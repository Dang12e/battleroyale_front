import { BaseItemLogic } from "./BaseItemLogic";

export enum ItemCode{
    none=-1,
    sword=0,
    armor=1,
    medkit=2,
    hammer=3,
    axe=4
}
export class ItemLogicRegistery
{
    private static itemlogics: BaseItemLogic[] = [
        new BaseItemLogic(ItemCode.sword,'sword_','sword',10,{active:0.6,end:1},'Kiếm'),
        new BaseItemLogic(ItemCode.armor,'doing_','armor',0,{active:1,end:1},'Giáp'),
        new BaseItemLogic(ItemCode.medkit,'doing_','medkit',10,{active:3,end:3},'Hộp y tế'),
        new BaseItemLogic(ItemCode.hammer,'hammer_','hammer',15,{active:1.5,end:2},'Búa'),
        new BaseItemLogic(ItemCode.axe,'axe_','axe',12,{active:0.6,end:1},'Rìu')
    ];
    public static getItemLogic(code:number): BaseItemLogic
    {
        return this.itemlogics[code];
    }
}