export class BaseItemLogic{
    constructor(public itemType:string,public staminaCost:number,public timeline:Timeline )
    {

    }
}
export interface Timeline{
    active:number;
    end:number;
}