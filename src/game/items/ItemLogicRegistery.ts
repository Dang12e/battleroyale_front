import { BaseItemLogic } from "./BaseItemLogic";

export enum ItemCode{
    none=-1,
    sword=0,
    armor=1,
    medkit=2
}
export class ItemLogicRegistery
{
    private static itemlogics: BaseItemLogic[] = [
        new BaseItemLogic(ItemCode.sword,'sword_','sword',10,{active:0.5,end:1}),
        new BaseItemLogic(ItemCode.armor,'doing_','armor',0,{active:1,end:1}),
        new BaseItemLogic(ItemCode.medkit,'doing_','medkit',10,{active:3,end:3})
    ];
    public static getItemLogic(code:number): BaseItemLogic
    {
        return this.itemlogics[code];
    }
}