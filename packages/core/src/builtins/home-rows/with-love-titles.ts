/**
 * What WithLove calls its titles in an address, with their IMDb ids. Each was
 * matched by name, and by description where there was any doubt, in December
 * 2026. A dash is for what has no page on IMDb: trailers, collections and such.
 */
// prettier-ignore
export const WITH_LOVE_TITLES: Record<'movie' | 'series', string> = {
  movie: `
    10-steps-to-love:tt13550066 10-truths-about-love:tt15483404 12-pups-of-christmas:tt11357028
    14-love-letters:tt15743068 3-bed-2-bath-1-ghost:tt28818121 3-holiday-tails:tt1942787
    a-beauty-the-beast-christmas:tt10925838 a-bestselling-kind-of-love:tt28795995 a-bet-with-the-matchmaker:tt23489390
    a-bluegrass-christmas:tt30816463 a-bramble-house-christmas:tt7657462 a-brides-nightmare:tt11904878
    a-brush-with-love:tt9783876 a-chance-for-christmas:tt14758476 a-christmas-arrangement:tt8672786
    a-christmas-castle-proposal-rip-2:tt29922811 a-christmas-comeback:- a-christmas-dance-reunion:tt14681620
    a-christmas-exchange:tt12932550 a-christmas-family-reunion:tt14777678 a-christmas-kiss:tt1790621
    a-christmas-masquerade:tt21220756 a-christmas-movie-christmas:tt11096888 a-christmas-post:tt32580848
    a-christmas-recipe-for-romance:tt11060704 a-christmas-stray:tt14758624
    a-christmas-tree-grows-in-colorado:tt12557978 a-christmas-village:tt9047392 a-christmas-wish-in-hudson:tt13624384
    a-cinderella-christmas:tt6185074 a-costa-rican-wedding:tt32820804 a-country-romance:tt12536348
    a-cowboy-christmas-romance:tt29521467 a-cowboy-love-song:- a-date-by-christmas-eve:tt10799008
    a-december-bride:tt5739680 a-dogwalkers-christmas-tale:tt3991066 a-fairytale-christmas:-
    a-family-christmas-gift:tt10926390 a-feeling-of-home:tt10136840 a-frosty-affair:tt3827868
    a-furry-little-christmas:tt15233326 a-godwink-christmas:tt8974850 a-godwink-christmas-meant-for-love:tt10926350
    a-godwink-christmas-miracle-of-love:tt16047114 a-harvest-wedding:tt7418206 a-heartland-christmas:tt2395123
    a-holiday-wish-come-true:- a-homecoming-for-the-holidays:tt11193190 a-killer-behind-closed-doors:tt15766002
    a-kind-of-magic:tt4789290 a-kiss-for-christmas:tt1790621 a-little-daytime-drama:tt14833702
    a-little-park-music:tt40336496 a-love-to-remember:tt13845504 a-machu-picchu-proposal:tt36615154
    a-majestic-christmas:tt9033636 a-match-in-manhattan:tt29213543 a-match-made-at-christmas:tt14577152
    a-melbourne-match:tt38047635 a-merry-christmas-match:tt10433222 a-merry-holiday:tt10975992
    a-merry-royal-christmas:tt31722804 a-moving-romance:tt5039242 a-nashville-wish:tt7018422
    a-new-years-resolution:tt11363582 a-perfect-christmas:tt5863634 a-perfect-match:tt13526198
    a-picture-perfect-wedding:tt13697800 a-price-above-rubies:tt0120793 a-princess-for-christmas:tt1083448
    a-proper-christmas:tt39602716 a-puppy-for-christmas:tt6275674 a-reason-for-the-season:tt33436942
    a-ring-by-spring:tt3346986 a-rocky-mountain-affair:tt15352738 a-romance-wedding:tt13345816
    a-royal-christmas-ball:tt7605144 a-royal-christmas-match:tt17663776 a-royal-corgi-christmas:tt21063466
    a-royal-in-paradise:tt21255308 a-royal-makeover:tt28091750 a-royal-recipe-for-love:tt27156857
    a-royal-romance-in-ibiza:tt36652079 a-royal-surprise:tt14674728 a-royal-wedding-a-royal-in-paradise-3:tt40235859
    a-royal-winter:tt6387232 a-safari-romance:tt12962240 a-second-chance-at-love:tt17490868
    a-slice-of-romance:tt14599718 a-snapshot-of-forever:tt14074586 a-star-crossed-christmas:tt6764496
    a-star-for-christmas:tt2566858 a-storybook-christmas:tt10176734 a-summer-in-brittany:tt19365260
    a-summer-in-marrakech:- a-summer-in-paris:- a-summer-in-southern-france:tt5834762 a-summer-in-tuscany:-
    a-summer-romance:tt10224134 a-summer-to-remember:tt8312392 a-tail-of-love:tt14058850
    a-taste-of-christmas:tt6478538 a-time-to-dance:tt4698740 a-timeless-christmas:tt13341414
    a-town-called-love:tt23806644 a-twist-of-christmas:tt8796786 a-very-charming-christmas-town:tt11929008
    a-very-corgi-christmas:tt10771556 a-very-country-christmas:tt7001906
    a-very-country-christmas-homecoming:tt12389030 a-very-country-wedding:tt9386068
    a-very-vintage-christmas:tt10295168 a-view-to-kill-for:tt24825170 a-vineyard-romance:tt14012034
    a-walk-to-remember:tt0281358 a-wedding-for-belle:tt33204529 a-wedding-to-remember:tt12567442
    a-wedding-wonderland:tt6364638 a-whirlwind-wedding:tt13357086 a-winter-getaway:tt13606142
    a-winter-princess:tt9556730 a-wish-come-true:tt4146410 accidentally-engaged:tt4742556
    accidentally-in-love:tt11107326 advance-retreat:tt5334108 after-the-storm:tt9247926 afterburn-aftershock:tt7116248
    all-aboard-for-love:tt22084064 all-for-love:tt0479724 all-of-my-heart:tt4460176
    all-of-my-heart-the-wedding:tt8589788 all-summer-long:tt10720816 all-things-valentine:tt5329524
    all-yours:tt5368354 aloha-with-love:tt16092122 along-came-a-nanny:tt3958180 amazing-grace:tt0454776
    amazing-winter-romance:tt10297640 amys-o:tt0280424 an-easter-bloom:tt30645182 an-hour-behind:tt6133806
    an-ozark-mountain-christmas:tt39295565 another-christmas-kiss:tt4280430 another-sweet-christmas:tt37048603
    anything-for-love:tt5340362 appetite-for-love:tt5458812 arranged-love:tt27003320 art-of-falling-in-love:tt9892388
    autumn-at-apple-hill:tt33060158 autumn-dreams:tt5066870 autumn-in-new-york:tt0174480 autumn-in-the-city:tt21256406
    autumn-in-the-vineyard:tt6041048 autumn-stables:tt8278648 baby-in-a-manger:tt9578428 back-to-love:tt6240470
    baked-with-a-kiss:tt20258072 baking-spirits-bright:tt14055444 baking-up-love:tt13684314
    be-mine-valentine:tt15205434 beaus-of-holly:tt13484446 beauty-and-the-billionaire:tt16578886
    beauty-from-pain:tt36585628 because-i-said-so:tt0490084 bee-my-love:tt39377308 been-there-all-along:tt22043484
    before-you-say-i-do:tt1318522 behind-the-scenes-ongeluk:- behind-the-scenes-relatie-alex-charlie:-
    best-christmas-party-ever:tt4065316 beverly-hills-wedding:tt13827742 bff-bride:tt8746226
    binnenkort-a-winter-princess:- binnenkort-heartland-s16:- blind-date-book-club:tt30505839
    blue-moon-ball:tt14849138 blueprint-to-the-heart:tt11916012 bottled-with-love:tt9876408
    bound-and-babysitting:tt4364866 branching-out:tt32045638 bridal-wave:tt4368496 brimming-with-love:tt5864236
    burning-lies:- cabin-connection:tt14442346 calling-for-love:tt12756656 candy-cane-candidate:tt15515934
    candy-coated-christmas:tt15302344 cant-buy-my-love:tt5864238 caribbean-summer:tt20114622 catch-the-wind:-
    caught-by-love:tt39096089 change-of-heart:tt5544464 chasing-waterfalls:tt13110420 chateau-christmas:tt13350688
    chocolate-covered-christmas:tt12953542 christmas-a-la-carte:tt14861278 christmas-a-la-mode:tt10210182
    christmas-around-the-corner:tt9101692 christmas-at-carbell-family-farm:tt30227353
    christmas-at-dollywood:tt10627564 christmas-at-field-ranch:tt37964718 christmas-at-graceland:tt8694374
    christmas-at-maple-creek:tt13190948 christmas-at-the-amish-bakery:tt27212784 christmas-by-starlight:tt13206476
    christmas-by-the-book:tt12670178 christmas-catch:tt8322908 christmas-ceo:tt15691922
    christmas-comes-home:tt12921552 christmas-crush:tt10854916 christmas-dance:tt2376272 christmas-harmony:tt8443810
    christmas-in-amish-country:tt37540683 christmas-in-evergreen-bells-are-ringing:tt13194940
    christmas-in-maple-hills:tt21375082 christmas-in-montana:tt11151688 christmas-in-my-heart:tt15655480
    christmas-in-paris:tt9347106 christmas-in-pine-valley:tt14789426 christmas-in-the-highlands:tt8708564
    christmas-in-the-rockies:tt12932534 christmas-in-the-wilds:tt13438634 christmas-in-vienna:tt13341400
    christmas-in-washington:tt14502376 christmas-in-wolf-creek:tt18546988 christmas-incorporated:tt5204384
    christmas-lovers-anonymous:tt14207306 christmas-mail:tt1663628 christmas-makeover:tt8354006
    christmas-movie-magic:tt15515522 christmas-on-the-bayou:tt2993674 christmas-on-the-menu:tt12968696
    christmas-on-the-ranch:tt28197705 christmas-on-the-river:tt10953626 christmas-on-the-slopes:tt21374548
    christmas-pen-pals:tt8942494 christmas-plus-one:tt21148452 christmas-scavanger-hunt:tt10768278
    christmas-star:tt16150878 christmas-time-capsule:tt27379141 christmas-unleashed:tt10964214
    christmas-unwrapped:tt12792442 christmas-wedding-runaway:tt10118110 christmas-with-a-prince:tt8667202
    christmas-with-a-prince-becoming-royal:tt10481792 christmas-with-felicity:tt14435184
    christmas-with-the-singhs:tt32730893 cloudy-with-a-chance-of-christmas:tt18278400
    cloudy-with-a-chance-of-love:tt4364338 coffee-shop:tt3530146 come-fly-with-me:tt29081098
    coming-home-for-christmas:tt7038614 cooking-with-love:tt7874116 country-hearts:tt27374441
    country-hearts-christmas:tt28083244 craft-me-a-romance:tt19868164 crazy-rich-and-deadly:tt12927636
    crossroad-springs-christmas-special:- cup-of-love:tt5105666 cupids-on-beacon-street:tt13983288
    cut-color-murder:tt16750392 dance-of-the-heart:- dare-to-say-yes:tt27131788 dashing-home-for-christmas:tt12965420
    daters-handbook:tt5364518 dear-john:tt0989757 death-in-the-cul-de-sac:tt29920812 designed-with-love:tt13839188
    destination-christmas:tt18298074 destination-wedding:tt6970518 diagnosis-delicious:tt5779686
    discovering-love:tt32446870 do-i-say-i-do:tt5518792 dont-go-breaking-my-heart:tt14039046
    dying-for-a-baby:tt8782912 eat-drink-and-be-married:tt10346362 eat-love-london:tt29311872 emma-bovary:tt16412384
    enchanted-christmas:tt7030416 engaging-father-christmas:tt6958760 english-estate:tt18502614
    fairfield-road:tt1629755 falling-for-the-competition:tt26675539 falling-for-the-manny:tt26410092
    falling-for-vermont:tt7131334 falling-for-you:tt8989874 falling-in-love-at-christmas:tt14723400
    falling-in-love-in-niagara:tt31727947 family-practice-coming-home:tt32150887 farm-to-fork-to-love:tt14219458
    fashionably-in-love:tt21631288 fashionably-yours:tt11808612 feast-of-love:tt0800027 feeling-butterflies:tt18313970
    finding-father-christmas:tt6245488 finding-love-in-big-sky-montana:tt15404468
    finding-love-in-san-antonio:tt14732424 fishing-for-love:tt13972476 flip-that-romance:tt9747392
    flowers-honey:tt14550450 fly-away-with-me:tt21616920 for-better-or-worse:tt13080832
    for-the-love-of-chocolate:tt14008268 forever:tt33015394 forever-christmas:tt9212666 forever-in-my-heart:tt10791618
    framed-by-my-sister:tt14714486 friend-request:- from-italy-with-love:tt38608731 from-the-heart:-
    frozen-in-love:tt7756492 get-him-back-for-christmas:tt32915236
    gilded-newport-mysteries-murder-at-the-breakers:tt30852822 good-morning-christmas:tt13109730
    griffin-phoenix:tt0460812 groundswell:tt20562474 guiding-emily:tt28338336 hannuka-on-the-rocks:tt33478583
    happily-never-after:tt6233612 harmony-from-the-heart:tt16374856 harmony-in-paradise:tt19868710
    harvest-love:tt2402095 harvest-moon:tt5076184 hats-off-to-love:tt36414389
    haunted-harmony-mysteries-buried-at-c:tt38355234 heart-of-the-manor:tt14958958 heartland-compilatie-s1-tm-s15:-
    hearts-around-the-table-jennas-first-love:tt35660830 hearts-around-the-table-joshs-third-serving:tt35975148
    hearts-around-the-table-sharis-second-act:tt35660835 hearts-of-winter:tt11439618
    hearts-under-the-olive-tree:tt28245146 hearts-vines:tt12291932 hello-its-me:tt5063384
    her-best-friends-wedding:tt18334732 her-magical-christmas:- here-kills-the-bride:tt14543404 hidden-gems:tt20724154
    hint-of-love:tt12739938 his-hers-ours:tt37171086 holiday-hearts:tt10925434 holiday-heist:tt10156020
    hollywood-dirt:tt6649066 home-by-spring:tt8025296 home-for-a-royal-heart:tt17663362 home-for-harvest:tt10388558
    home-sweet-christmas:tt33244712 home-sweet-home-movie:- hometown-hero:tt5675746 hometown-holiday:tt8659750
    hometown-remedy:tt14721754 hopeless-romantic:tt5775814 how-to-find-forever:tt16357768
    how-to-win-a-prince:tt27041265 i-do-i-do-i-do:tt4380748 i-me-wed:tt0991164 identical-love:tt13491628
    in-the-key-of-love:tt10136908 inventing-the-christmas-prince:tt20892688 jane-mysteries-too-much-to-lose:tt33132332
    jazz-ramsey-a-k-9-mystery:tt32890175 jobs-to-love-in-june:- june-in-january:tt3354866
    just-for-the-summer:tt10998174 just-friends:- just-in-time:tt31588163 just-jake:tt23640366 just-my-type:tt11656836
    just-the-way-you-are:tt4380580 karen-kingsburys-the-bridge:tt4698718 karen-kingsburys-the-bridge-part-2:tt5439464
    key-to-love:tt14873756 killer-on-the-island:- killer-reputation:tt9047382 kiss-at-pine-lake:tt1942900
    kiss-the-cook:tt16310478 late-bloomer:tt5288136 law-of-attraction:tt9730696 lead-with-your-heart:tt4882698
    learning-to-love:tt27682667 lease-on-love:tt19858950 legend-of-the-lost-locket:tt30223844
    lemonade-stand-romance:tt20421084 letter-never-sent:tt4364882 lights-camera-christmas:tt22246560
    like-cats-dogs:tt6669590 listen-out-for-love:tt14704394 liza-liza-skies-are-grey:tt3766340
    lonestar-christmas:tt12579258 long-lost-christmas:tt22307560 looking-for-dr-love:-
    lost-and-found-in-rome:tt11423828 lost-in-paradise:tt39095566 love-across-time:tt34328066 love-alaska:tt9382100
    love-always-santa:tt6085974 love-amongst-the-stars:tt15822868 love-and-penguins:tt15051960
    love-and-sunshine:tt10369978 love-and-the-radio-star:tt18564268 love-at-daisy-hills:tt13085592
    love-at-first-bark:tt6456614 love-at-first-dance:tt8430044 love-at-first-glance:tt6338374
    love-at-first-like:tt22492100 love-at-look-lodge:tt11212172 love-at-lookout-lake:tt33270254
    love-at-mariposa-beach:tt15940358 love-at-sea:tt7936538 love-at-sky-gardens:tt15565698
    love-at-sunset-terrace:tt11047912 love-at-the-christmas-contest:tt14187584 love-at-the-lodge:tt18884898
    love-at-the-shore:tt6937070 love-birds:- love-blossoms:tt6455992 love-by-accident:tt11060626
    love-by-chance:tt5566660 love-comes-softly-2003:tt0345591 love-exclusively:tt5646992 love-fall-order:tt10887504
    love-fashion-repeat:tt16411844 love-finds-you-in-charm:tt4122118 love-for-starters:tt14713796
    love-game-match:tt14490594 love-glamping:tt8531658 love-hacks:tt21950088 love-in-andalusia:-
    love-in-bloom:tt14960572 love-in-bora-bora:- love-in-design:tt8555248 love-in-full-swing:tt13843828
    love-in-harmony-valley:tt11740766 love-in-jaipur:tt6169844 love-in-lapland:- love-in-mauritius:- love-in-monaco:-
    love-in-paradise:tt5313016 love-in-saint-petersburg:tt11286554 love-in-storytown:tt27774593
    love-in-sunflower-valley:tt14107648 love-in-the-maldives:tt26938504 love-in-the-sun:tt10136864
    love-in-translation:tt13893970 love-in-vienna:- love-in-whitbrooke:tt14200814 love-in-wolf-creek:tt18075698
    love-in-zion-national:tt27651275 love-is-a-dogs-best-friend:tt37538636 love-is-a-piece-of-cake:tt11707320
    love-jacked:tt4329242 love-knots:tt13983454 love-locks:tt6382412 love-lost-and-found:tt13303456
    love-map:tt14790908 love-marks-the-spot:tt22523940 love-of-course:tt8989870 love-of-the-irish:tt31943282
    love-off-the-page:tt14832588 love-on-a-limb:tt5968910 love-on-fire:tt15280960 love-on-harbor-island:tt11864126
    love-on-iceland:tt11274564 love-on-repeat:tt8130252 love-on-retreat:tt18081516 love-on-the-air:tt4539828
    love-on-the-menu:tt9695612 love-on-the-reef:tt21333374 love-on-the-right-course:tt30143873
    love-on-the-rise:tt9749144 love-on-the-road:tt14444018 love-on-the-sidelines:tt5302658 love-on-the-vines:tt5052038
    love-on-trend:tt14200784 love-on-your-doorstep:tt22866796 love-once-and-always:tt7785106
    love-romance-chocolate:tt9552488 love-served-here:tt23328174 love-strikes-twice:tt15209000
    love-struck-cafe:tt7520274 love-switch:tt32124522 love-take-two:tt10136902 love-takes-flight:tt9876426
    love-to-the-rescue:tt9759918 love-under-the-olive-tree:tt10782366 love-under-the-stars:tt4658578
    love-unleashed:tt9760256 love-unleashed-aka-moonlight-bay:tt26217318 love-where-to-find-it:tt14684154
    loves-abiding-joy-2006:tt0785025 loves-complicated:tt5212042 loves-enduring-promise-2004:tt0402348
    loves-last-resort:tt6398360 loves-long-journey-2005:tt0486420 loves-match:tt13893668 loves-second-act:tt21450592
    loves-second-chance:tt11844502 loves-sweet-recipe:tt14149826 lucky-in-love:tt3356654
    maggies-christmas-miracle:tt7714136 magical-christmas-shoes:tt10963986 make-me-a-match:tt27139675
    managing-manhattan:tt5734214 married-by-christmas:tt5073652 married-by-mistake:tt21403538
    marry-me-in-yosemite:tt21292672 marrying-father-christmas:tt8022676 matching-hearts:tt11662610
    matchmaker-santa:tt2400685 me-and-mr-christmas:tt27695431 me-and-mr-right:tt21239202 mechanics-of-love:tt5493392
    meet-me-in-paris:tt26689543 meet-me-in-rome:tt27665957 meet-you-in-scotland:tt22746612
    memories-of-christmas:tt8990334 merry-kissmas:tt5210380 merry-liddle-christmas:tt10887880
    merry-liddle-christmas-wedding:tt12821388 merry-matrimony:tt5210048 mid-love-crisis:tt21932636
    midnight-at-the-magnolia:tt13318052 midnight-masquerade:tt4087916 miss-christmas:tt7588798
    miss-valentine:tt26901713 mistletoe-magic:tt10920660 mommys-cheating-scandal:tt11866096 moms-day-away:tt3593916
    moonlight-in-vermont:tt6587078 mothers-and-daughters:- mothers-of-the-bride:tt3804756
    mountain-rescue-romance:tt25049966 mr-christmas:- mr-manhattan:tt27881035 mr-pawsitively-perfect:tt26446577
    mr-right:tt28639015 mr-write:tt6170838 ms-match:tt20893734 ms-matched:tt5692030 murder-for-sale:tt27165162
    my-argentine-heart:tt34937354 my-best-friends-bouquet:tt12972410 my-best-friends-christmas:tt11230402
    my-birthday-romance:tt13099852 my-boss-wedding:tt15940304 my-boyfriends-dogs:tt3647110
    my-christmas-dream:tt5949946 my-christmas-guide:tt29353026 my-christmas-hero:tt27542956
    my-christmas-love:tt6104760 my-christmas-storybook-with-you:tt43620273 my-favorite-christmas-tree:tt19895682
    my-grown-up-christmas-list:tt21058846 my-heart-remembers:tt10160282 my-one-only:tt10651668 my-sassy-girl:tt0404254
    my-valentine:- nearlyweds:tt2193456 nelly-knows-mysteries-a-fatal-engagement:tt32063324
    never-too-late-to-celebrate:tt28477301 new-in-town:tt1095174 new-years-kiss:tt9663982
    nightmare-neighborhood-moms:tt14629026 no-time-like-christmas:tt10804410 north-to-home:tt15822830
    northern-lights-of-christmas:tt9029324 october-kiss:tt5076032 off-the-menu:tt6140580 oktober-overzicht:-
    on-the-12th-date-of-christmas:tt12822926 on-the-twelfth-day-of-christmas:tt5210078 once-upon-a-date:tt5670842
    one-delicious-christmas:tt21821886 one-of-a-kind-love:tt13012364 one-perfect-match:tt27722604
    one-starry-christmas:tt4159212 one-summer:tt15208950 our-christmas-mural:tt29513309 our-dream-wedding:tt14488126
    our-italian-christmas-memories:tt22258198 our-take-on-love:tt17508352 over-her-dead-body:tt0785007
    paging-mr-darcy:tt29889566 pattern-of-love:- pearl-in-paradise:tt8466726 perfect-on-paper:tt3630228
    perfect-wedding:- picture-a-perfect-christmas:tt10553910 picture-perfect-romance:tt21629608
    picture-perfect-royal-christmas:tt10154790 planning-for-joy:tt20834134 planning-on-forever:tt16354442
    plus-one-at-an-amish-wedding:tt17178096 polar-opposites:tt34937026 prescription-for-love:tt8890158
    private-princess-christmas:tt33400340 project-baby:tt21799362 pumpkin-pie-wars:tt6076802
    puppy-love-for-christmas:tt13142446 quest-for-love:tt19718006 raise-a-glass-to-love:tt15209944
    reading-writing-and-romance:tt2816628 recipe-for-love:tt4067256 redemption-in-cherry-springs:tt14913290
    reluctant-nanny:tt4417186 rent-a-groom:tt15352290 rescuing-madison:tt3729860 retreat-to-paradise:tt11192714
    right-in-front-of-me:tt14039078 road-less-traveled:tt5990386 road-to-christmas:tt8732914 road-to-galena:tt13615030
    road-trip-romance:tt17023234 rodeo-and-juliet:tt4693860 romance-at-the-vineyard:tt24484844
    romance-in-the-air:tt12587514 romance-in-the-wilds:tt13438628 romance-on-the-menu:tt11388822
    romance-on-the-ranch:tt29666891 romance-to-the-rescue:tt19316140 romance-with-a-twist:tt30259980
    romancing-the-birthday-girl:tt13956548 romantic-friction:tt26688466 romantic-rewrite:tt17508270
    romantically-speaking:tt4364862 rome-in-love:tt7049178 royal-blossom:tt11423854 royal-new-years-eve:tt7654082
    royal-rendezvous:tt26245570 royally-ever-after:tt8433858 royally-screwed:tt37970570 runaway-romance:tt6699114
    running-for-grace:tt5696326 sailing-into-love:tt10136854 same-time-next-week:tt5985260 sand-dollar-cove:tt14549712
    sandra-browns-white-hot:tt5589750 sappy-holiday:tt19037878 save-the-wedding:tt12539024 save-this-dance:tt6862864
    saving-christmas-spirit:tt15568228 saving-the-christmas-ranch:tt32261455 scented-with-love:tt17483546
    scouting-for-christmas:tt33428925 sealed-with-a-kiss:- season-for-love:tt8826626 seasoned-with-love:tt13013696
    secret-millionaire:tt5779286 secret-summer:tt4743250 secrets-of-a-golddigger-killer:tt13516094 secrets-that-kill:-
    sense-sensibility:tt31068365 shadow-island-mysteries-the-last-chri:tt1797514
    shadow-island-mysteries-wedding-for-one:tt1655629 shifting-gears:tt31519881 shoelaces-for-christmas:tt9134798
    sincerely-yours-truly:tt10372548 sister-dating-swap:tt26681039 sisters-of-the-groom:tt5779862
    six-degrees-of-santa:tt21440964 snapshot-of-love:tt13550090 snatched-from-mommy:tt13682926
    snowbody-like-you:tt44568283 snowbound-for-christmas:tt10642244 snowcoming:tt9323966
    snowed-in-for-christmas:tt14256092 so-you-said-yes:tt4185152 sound-of-christmas:tt6260218
    south-beach-love:tt15214710 spotlight-under-the-mistletoe:tt9296692
    squeaky-clean-mysteries-hazardous-duty:tt14732330 stepping-into-love:tt21963768 stolen-in-her-sleep:tt15382076
    stop-the-wedding:tt5688480 stranded-pearl:tt6468080 styled-with-love:tt17155284 summer-at-charlottes:tt21158228
    summer-in-the-vineyard:tt7042586 summer-love:tt4997624 summer-sparks:tt42669039 summer-villa:tt5922484
    sun-sand-romance:tt7064954 surprised-by-love:tt4016588 sweet-as-pie:tt15560208 sweet-autumn:tt13057170
    sweet-carolina:tt14477372 sweet-home-carolina:tt5319656 sweet-mountain-christmas:tt10963938
    sweet-navidad:tt15057086 sweet-pecan-summer:tt15202038 sweet-surrender:- swept-up-by-christmas:tt13342118
    take-my-hand:tt16025158 taking-a-chance-on-love:tt1327812 taking-a-shot-at-love:tt13606088
    taking-the-reins:tt15112934 tangled:tt15173232 team-bride:tt21239272 technically-yours:tt32083760
    the-27-hour-day:tt14632158 the-abigail-mysteries:- the-art-of-us:tt6914742 the-attraction-test:tt18306248
    the-baby-proposal:tt10783168 the-beach-house:tt7598968 the-beauty-of-love:- the-best-version-of-love:tt21836268
    the-birthday-wish:tt6432062 the-boyfriend-trap-fr-en:tt21198470 the-christmas-ball:tt11667022
    the-christmas-chalet:tt10383902 the-christmas-contract:tt8613908 the-christmas-cottage:tt5997848
    the-christmas-detective:tt29628639 the-christmas-house:tt12950902 the-christmas-listing:tt11753704
    the-christmas-mixer:tt37983291 the-christmas-parade:tt4065324 the-christmas-planner:-
    the-christmas-retreat:tt21334846 the-christmas-sitters:tt13652894 the-christmas-spirit:tt3101386
    the-christmas-temp:tt10964532 the-christmas-yule-blog:tt12987036 the-clue-to-love:tt14149740
    the-color-of-rain:tt3004852 the-convenient-groom:tt5668196 the-dancing-detective-a-deadly-tango:tt27337668
    the-date-whisperer:tt25522652 the-engagement-plan:tt27543581 the-engagement-plot:tt16043214
    the-good-witchs-charm:tt2273004 the-good-witchs-destiny:tt2273024 the-good-witchs-family:tt1874757
    the-good-witchs-gift:tt1560779 the-great-holiday-bake-war:tt22245568 the-happiness-playbook:tt20672810
    the-happy-camper:tt16341258 the-heiress-and-the-handyman:- the-honeymoon-pact:tt22503526
    the-irresistible-blueberry-farm:tt6131636 the-jane-mysteries-a-deadly-prescription:tt30887705
    the-jane-mysteries-inheritance-lost:tt27199947 the-jane-mysteries-murder-at-moseby:tt33132312
    the-joneses-unplugged:tt5779828 the-last-bridesmaid:tt10136884 the-last-christmas-home:tt8420670
    the-love-advisor:tt25968638 the-love-gala:tt23830494 the-love-issue:tt22055830 the-love-subscription:tt20201910
    the-maltese-holiday:tt12269268 the-marry-me-pact:tt27917079 the-matchmakers-playbook:tt7913934
    the-memory-book:tt3593926 the-more-love-grows:tt28511586 the-movie-star-and-the-cowboy:tt21342760
    the-nature-of-romance:tt13098300 the-next-best-thing:tt0156841 the-nine-kittens-of-christmas:tt15226096
    the-nine-lives-of-christmas:tt3889642 the-office-mix-up:tt9114660 the-office-temps:-
    the-pa-and-the-manhattan-prince:tt29137326 the-perfect-bride:tt6874542 the-perfect-bride-wedding-bells:tt8231086
    the-perfect-catch:tt6782486 the-perfect-manicure:tt24246004 the-perfect-pairing:tt14459724
    the-perfect-setting:tt34783302 the-presence-of-love:tt16368004 the-princess-and-the-bodyguard:tt19226340
    the-proposal-spot:tt26420130 the-real-west:tt33337070 the-reluctant-royal:tt35558993 the-right-girl:tt4462668
    the-road-ahead-movie:tt7487342 the-royal-bake-off:tt28133763 the-royal-nanny:tt22247450 the-royal-we:tt35558973
    the-sauce-of-love:tt13842628 the-secret-sauce:tt14489062 the-secrets-of-bella-vista:tt21617068
    the-shell-collector:tt21814412 the-singles-guidebook:tt17678164 the-song-to-my-heart:tt14645614
    the-soulmate-search:tt20899884 the-spirit-of-christmas:tt4434688 the-story-of-love:tt15205498
    the-story-of-us:tt9602544 the-submarine-kid:tt3217994 the-sweeter-side-of-life:tt1278027
    the-thanksgiving-house:tt2640502 the-truth-about-christmas:tt8805246 the-truth-about-love:tt0407269
    the-valley-of-love:tt13496136 the-vows-we-keep:tt15214826 the-way-to-the-heart:tt14590480
    the-way-to-you:tt39300766 the-wedding-chapel:tt2277840 the-wedding-contest:tt26468888
    the-wedding-contract:tt27812140 the-wedding-cottage:tt27010338 the-wedding-date:tt0372532
    the-wedding-do-over:tt5971394 the-wedding-planner:tt0209475 the-wedding-rule:tt23034806
    the-wrong-daugther:tt7430654 this-little-love-of-mine:tt12546872 this-magic-moment:tt2462824
    this-time-each-year:tt33503189 three-dates-to-forever:tt25035940
    time-for-her-to-come-home-for-christmas:tt29513328 time-for-us-to-come-home:tt13169850
    time-for-you-to-come-home:tt11068326 timeless-love:tt9702698 timeless-tidings-of-joy:tt37930368
    tis-the-season-for-love:tt5056034 to-barcelona-forever:tt35775376 to-barcelona-with-love:tt36778003
    to-catch-a-spy:tt14500264 to-philly-with-love:tt40336528 tomboy:tt6097984 touched-by-romance:tt3824296
    trivia-night-mysteries-a-question-of-murder:tt38770204 true-love-blooms:tt9759938 truly-madly-sweetly:tt7116712
    trust-the-man:tt0427968 tulips-in-spring:tt5605328 two-chefs-and-a-wedding-cake:tt23903196 two-for-tee:tt39601847
    two-for-the-win:tt13605268 two-tickets-to-paradise:tt19733952 under-the-autumn-moon:tt8863322
    under-the-christmas-tree:tt15515882 unleashing-mr-darcy:tt5231268 unthinkably-good-things:tt18955596
    valentine-ever-after:tt3515524 valentine-in-the-vineyard:tt9556850 valentines-town:tt26921253
    very-very-valentine:tt7936510 vote-one-for-love:tt29145891 wait-with-me:tt23147592 walking-the-dog:tt6439776
    wedding-at-graceland:tt9777092 wedding-bells:tt5670394 wedding-cake-dreams:tt13526660
    wedding-every-weekend:tt12660882 wedding-in-the-hamptons:tt21816848 wedding-season:tt27689885
    welcome-to-valentine:tt25391092 what-the-nanny-saw:tt14960810 what-we-do-for-love:tt26535269
    when-calls-the-heart-de-film:tt20447562 when-duty-calls:tt4861950 when-hope-calls-behind-the-scenes:-
    when-love-blooms:tt14717110 when-sparks-fly:tt3512900 where-the-wind-blows:tt32649844
    while-you-were-dating:tt6295106 win-lose-or-love:tt4667832 win-place-love:tt37086390 winter-castle:tt9287492
    winter-of-love:- winters-dream:tt7594384 write-before-christmas:tt10345008
    writing-around-the-christmas-tree:tt14721936 written-in-the-sand:tt32277299 yellowstone-romance:tt15017900
    you-had-me-at-aloha:tt14695276 you-may-kiss-the-bridesmaid:tt12829388 youll-never-leave-me:tt16433696
    yuletide-the-knot:tt26563552`,
  series: `
    a-hannah-swensen-mystery:- a-very-country-collection:- ainsley-mcgregor-mysteries:- aurora-teagarden-mysteries:-
    beauty-and-the-billionaire:- bomb-girls:tt1955311 cedar-cove:tt2871832 christmas-with-a-prince-collection:-
    chronicle-mysteries:- crossroad-springs:tt37960071 crossroad-springs-bonus:- crossword-mysteries:-
    curious-caterer-mysteries:- date-my-dad:tt5012346 detective-mclean:tt4671682 doctor-thorne-miniseries:tt4938084
    driven:tt8451888 emma-fielding-mysteries:- fixer-upper-mysteries:- frankie-drake-mysteries:tt6881870
    garage-sale-mysteries:- gourmet-detective-mysteries:- heartland:tt0839847 hearts-around-the-table:-
    imaginary-mary:tt5711138 in-the-vineyard-trilogy:- inga-lindstrom-series:tt0920505 jane-eyre:tt0780362
    la-busqueda-de-laura:- little-women:tt6853528 love-after-loving:tt6556846 love-coach:- marry-me:tt1721323
    marthas-vineyard-mysteries:- mcleods-daughters:tt0292414 mr-mrs-murder:tt2390791 mystery-101:-
    one-winter-collection:- picture-perfect-mysteries:- playdate:- pride-and-prejudice:tt0112130
    providence-falls:tt35166700 ride:tt5527612 rosamund-pilcher-german-series:- rosamunde-pilchers-coming-home:-
    rosamunde-pilchers-four-seasons:tt1272883 rosamunde-pilchers-september:tt0117601
    rosamunde-pilchers-shades-of-love:tt1671386 rosamunde-pilchers-summer-solstice:-
    rosamunde-pilchers-the-shell-seekers:- rosamunde-pilchers-winter-solstice:- ruby-herring-mysteries:-
    sanditon:tt8685324 saving-hope:tt1954804 seeking-persephone:tt29666911 sense-and-sensibility:tt0847150
    signed-sealed-delivered:tt3592718 sisi-empress-of-austria-2009:- the-groomsmen:- the-love-club:-
    the-paradise:tt2391224 the-wedding-march:- the-wedding-planners:tt11013606 true-love:tt2065460
    when-calls-the-heart:tt2874692 when-hope-calls:tt9145334 wild-roses:tt1239185 wildfire:tt0439879
    wrong-girl:tt5841196`,
};
