export class BaseItemLogic{
    constructor(public code:number,public animKey:string,public iconKey:string,public staminaCost:number,public timeline:Timeline )
    {

    }
}
export interface Timeline{
    active:number;
    end:number;
}