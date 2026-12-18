import { BaseItemLogic } from "./BaseItemLogic";

export class ItemLogicRegistery
{
    private static itemlogics: Map<string,BaseItemLogic>=new Map<string,BaseItemLogic>(
        [['armor',new BaseItemLogic('armor',0,{active:0.5,end:1})],


         ]
    );
    public static getItemLogic(itemtype:string)
    {
        return this.itemlogics.get(itemtype);
    }
}