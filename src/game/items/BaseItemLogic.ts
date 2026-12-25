export class BaseItemLogic{
    constructor(public code:number,public animKey:string,public iconKey:string,public staminaCost:number,public timeline:Timeline,public displayName:string )
    {

    }
}
export interface Timeline{
    active:number;
    end:number;
}