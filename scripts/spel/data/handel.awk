BEGIN{FS=","; n=split(P,a," "); for(i=1;i<=n;i++){split(a[i],b,"="); m=split(b[2],c,"+"); for(j=1;j<=m;j++){pre[c[j]]=b[1]; len[length(c[j])]=1}}}
NR>1{for(l in len){k=substr($4,1,l); if(k in pre){p=pre[k]; x[p" "$2]+=$5; mm[p" "$3]+=$5; f[p" "$2" "$3]+=$5}}}
END{for(k in x)print "X",k,x[k]; for(k in mm)print "M",k,mm[k]; for(k in f)if(f[k]>2000)print "F",k,f[k]}
