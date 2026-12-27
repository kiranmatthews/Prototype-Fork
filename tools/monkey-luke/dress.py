from argparse import ArgumentParser
from fit import Skin, bind, ART, contact
import face
import body


def main():
    cli = ArgumentParser()
    cli.add_argument('--bind', help='Reuse the rest pose saved by bind.mjs')
    cli.add_argument('--quick', action='store_true', help='Skip ambient occlusion while fitting')
    args = cli.parse_args()
    bind(args.bind)
    head = Skin('face')
    face.skull(head)
    face.muzzle(head)
    face.nose(head)
    hair = Skin('mane')
    face.locks(hair)
    crown = Skin('crown', 5000)
    face.diadem(crown)
    torso = Skin('torso')
    body.chest(torso)
    body.arms(torso)
    coat = Skin('coat')
    body.pelt(coat)
    hands = [Skin('hand-'+side) for side in ('l','r')]
    cuffs = [Skin('cuff-'+side,5000) for side in ('l','r')]
    for i, side in enumerate(('l','r')):
        body.hand(hands[i],side)
        body.cuff(cuffs[i],side)
    waist = Skin('wrap')
    body.island_dress(waist)
    assets = [head, hair, crown, torso, coat, waist, *hands, *cuffs]
    for piece in assets:
        piece.finish()
    if not args.quick:
        contact([head, hair, crown], 1.31)
        contact([torso, coat, waist, *cuffs], 1.52)
        for hand in hands:
            contact([hand], .65)
    ART.mkdir(exist_ok=True, parents=True)
    for piece in assets:
        piece.save()


if __name__ == '__main__':
    main()
