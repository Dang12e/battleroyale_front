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
        new BaseItemLogic(0,'sword_',0,{active:0.5,end:1}),
        new BaseItemLogic(1,'doing_',0,{active:1,end:1}),
        new BaseItemLogic(2,'doing_',0,{active:3,end:3})
    ];
    public static getItemLogic(code:number): BaseItemLogic
    {
        return this.itemlogics[code];
    }
}